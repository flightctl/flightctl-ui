import * as React from 'react';
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Bullseye,
  PageSection,
  Spinner,
  Title,
  Wizard,
  WizardStep,
  type WizardStepType,
} from '@patternfly/react-core';
import { Formik, type FormikErrors } from 'formik';

import { type EnrollmentApprovalPolicy } from '@flightctl/types';

import { useAppContext } from '../../../hooks/useAppContext';
import { useFetch } from '../../../hooks/useFetch';
import { Link, ROUTE, useNavigate } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../../types/rbac';
import { getErrorMessage } from '../../../utils/error';
import { isWizardStepDisabled } from '../../../utils/wizards';
import ErrorBoundary from '../../common/ErrorBoundary';
import LeaveFormConfirmation from '../../common/LeaveFormConfirmation';
import PageWithPermissions from '../../common/PageWithPermissions';
import { usePermissionsContext } from '../../common/PermissionsContext';
import ResourceLink from '../../common/ResourceLink';
import ApprovalPolicyWizardFooter from './ApprovalPolicyWizardFooter';
import GeneralStep, { generalStepId, isGeneralStepValid } from './steps/GeneralStep';
import MatchingStep, { isMatchingStepValid, matchingStepId } from './steps/MatchingStep';
import ReviewStep, { reviewStepId } from './steps/ReviewStep';
import { useEditApprovalPolicy } from './useEditApprovalPolicy';
import { type ApprovalPolicyFormValues, getInitialValues, getPolicyPatches, getPolicyResource } from './utils';
import { getValidationSchema } from './validation';

const orderedIds = [generalStepId, matchingStepId, reviewStepId];

const getValidStepIds = (formikErrors: FormikErrors<ApprovalPolicyFormValues>): string[] => {
  const validStepIds: string[] = [];
  if (isGeneralStepValid(formikErrors)) {
    validStepIds.push(generalStepId);
  }
  if (isMatchingStepValid(formikErrors)) {
    validStepIds.push(matchingStepId);
  }
  // Review step is always valid. We disable it if some of the previous steps are invalid
  if (validStepIds.length === orderedIds.length - 1) {
    validStepIds.push(reviewStepId);
  }
  return validStepIds;
};

const ApprovalPolicyWizard = () => {
  const { t } = useTranslation();
  const { post, patch } = useFetch();
  const navigate = useNavigate();
  const [error, setError] = React.useState<unknown>();
  const [currentStep, setCurrentStep] = React.useState<WizardStepType>();
  const [policyId, policy, loading, editError] = useEditApprovalPolicy();

  const isEdit = !!policyId;

  let body: React.ReactNode;

  if (loading) {
    body = (
      <Bullseye>
        <Spinner />
      </Bullseye>
    );
  } else if (editError) {
    body = (
      <Alert isInline variant="danger" title={t('An error occurred')}>
        {getErrorMessage(editError)}
      </Alert>
    );
  } else {
    body = (
      <Formik<ApprovalPolicyFormValues>
        initialValues={getInitialValues(policy)}
        validationSchema={getValidationSchema(t)}
        validateOnMount
        onSubmit={async (values) => {
          setError(undefined);
          try {
            if (isEdit) {
              const patches = getPolicyPatches(policy as EnrollmentApprovalPolicy, values);
              if (patches.length > 0) {
                await patch<EnrollmentApprovalPolicy>(`enrollmentapprovalpolicies/${policyId}`, patches);
              }
            } else {
              await post<EnrollmentApprovalPolicy>('enrollmentapprovalpolicies', getPolicyResource(values));
            }
            navigate({ route: ROUTE.APPROVAL_POLICY_DETAILS, postfix: values.name });
          } catch (e) {
            // Keeps the server message (e.g. overlap or invalid expression) visible on the review step
            setError(e);
          }
        }}
      >
        {({ errors: formikErrors }) => {
          const validStepIds = getValidStepIds(formikErrors);
          return (
            <>
              <LeaveFormConfirmation />
              <Wizard
                footer={<ApprovalPolicyWizardFooter isEdit={isEdit} />}
                onStepChange={(_, step) => {
                  if (error) {
                    setError(undefined);
                  }
                  setCurrentStep(step);
                }}
              >
                <WizardStep name={t('General info')} id={generalStepId}>
                  {(!currentStep || currentStep?.id === generalStepId) && (
                    <GeneralStep isEdit={isEdit} currentCertificateName={policy?.spec.certificateName} />
                  )}
                </WizardStep>
                <WizardStep
                  name={t('Matching and labels')}
                  id={matchingStepId}
                  isDisabled={isWizardStepDisabled(matchingStepId, orderedIds, validStepIds)}
                >
                  {currentStep?.id === matchingStepId && <MatchingStep />}
                </WizardStep>
                <WizardStep
                  name={isEdit ? t('Review and save') : t('Review and create')}
                  id={reviewStepId}
                  isDisabled={isWizardStepDisabled(reviewStepId, orderedIds, validStepIds)}
                >
                  {currentStep?.id === reviewStepId && <ReviewStep error={error} />}
                </WizardStep>
              </Wizard>
            </>
          );
        }}
      </Formik>
    );
  }

  const title = isEdit ? t('Edit approval policy') : t('Create approval policy');

  return (
    <>
      <PageSection hasBodyWrapper={false} type="breadcrumb">
        <Breadcrumb>
          <BreadcrumbItem>
            <Link to={ROUTE.APPROVAL_POLICIES}>{t('Approval policies')}</Link>
          </BreadcrumbItem>
          {policyId && (
            <BreadcrumbItem>
              <ResourceLink id={policyId} routeLink={ROUTE.APPROVAL_POLICY_DETAILS} />
            </BreadcrumbItem>
          )}
          <BreadcrumbItem isActive>{title}</BreadcrumbItem>
        </Breadcrumb>
      </PageSection>
      <PageSection hasBodyWrapper={false}>
        <Title headingLevel="h1" size="3xl">
          {title}
        </Title>
      </PageSection>
      <PageSection hasBodyWrapper={false} type="wizard">
        <ErrorBoundary>{body}</ErrorBoundary>
      </PageSection>
    </>
  );
};

const approvalPolicyWizardPermissions = [
  { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.CREATE },
  { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.PATCH },
  { kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.LIST },
];

const ApprovalPolicyWizardWithPermissions = () => {
  const {
    router: { useParams },
  } = useAppContext();
  const { approvalPolicyId } = useParams<{ approvalPolicyId: string }>();
  const { checkPermissions, loading } = usePermissionsContext();
  const [createAllowed, patchAllowed, canListCertificates] = checkPermissions(approvalPolicyWizardPermissions);
  const allowed = approvalPolicyId ? patchAllowed : createAllowed;
  return (
    <PageWithPermissions allowed={allowed && canListCertificates} loading={loading}>
      <ApprovalPolicyWizard />
    </PageWithPermissions>
  );
};

export default ApprovalPolicyWizardWithPermissions;
