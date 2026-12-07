import * as React from 'react';
import {
  Alert,
  CodeBlock,
  CodeBlockCode,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import { useFormikContext } from 'formik';

import { useTranslation } from '../../../../hooks/useTranslation';
import { getErrorMessage } from '../../../../utils/error';
import { ReviewCard, ReviewLabelSection } from '../../../Device/EditDeviceWizard/ReviewStepSections';
import CertificateTimeline from '../CertificateTimeline';
import { type ApprovalPolicyFormValues } from '../utils';

export const reviewStepId = 'review';

const ReviewStep = ({ error }: { error?: unknown }) => {
  const { t } = useTranslation();
  const { values } = useFormikContext<ApprovalPolicyFormValues>();

  return (
    <Stack hasGutter>
      <ReviewCard title={t('General information')}>
        <DescriptionList isHorizontal isCompact>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Policy name')}</DescriptionListTerm>
            <DescriptionListDescription>{values.name}</DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Certificate')}</DescriptionListTerm>
            <DescriptionListDescription>{values.certificateName}</DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Status')}</DescriptionListTerm>
            <DescriptionListDescription>{values.enabled ? t('Enabled') : t('Disabled')}</DescriptionListDescription>
          </DescriptionListGroup>
        </DescriptionList>
      </ReviewCard>
      <ReviewCard title={t('Matching')}>
        <DescriptionList isHorizontal isCompact>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Match expression')}</DescriptionListTerm>
            <DescriptionListDescription>
              <CodeBlock>
                <CodeBlockCode>{values.matchExpression.trim()}</CodeBlockCode>
              </CodeBlock>
            </DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('TPM verification required')}</DescriptionListTerm>
            <DescriptionListDescription>
              {values.requireTPMVerification ? t('Yes') : t('No')}
            </DescriptionListDescription>
          </DescriptionListGroup>
          <ReviewLabelSection sectionId="device-labels" title={t('Device labels')} labels={values.deviceLabels} />
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Allowed incoming labels')}</DescriptionListTerm>
            <DescriptionListDescription>
              {values.allowedIncomingLabels.length > 0 ? values.allowedIncomingLabels.join(', ') : t('None')}
            </DescriptionListDescription>
          </DescriptionListGroup>
        </DescriptionList>
      </ReviewCard>
      <ReviewCard title={t('Limits')}>
        <DescriptionList isHorizontal isCompact>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Approval limit')}</DescriptionListTerm>
            <DescriptionListDescription>
              {values.approvalLimit === '' ? t('Unlimited') : values.approvalLimit}
            </DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Auto-approval window')}</DescriptionListTerm>
            <DescriptionListDescription>
              {values.autoApprovalWindowDays === ''
                ? t('No window')
                : t('{{count}} days after certificate issuance', { count: values.autoApprovalWindowDays })}
            </DescriptionListDescription>
          </DescriptionListGroup>
        </DescriptionList>
        <CertificateTimeline certificateName={values.certificateName} windowDays={values.autoApprovalWindowDays} />
      </ReviewCard>
      {error ? (
        <StackItem>
          <Alert isInline variant="danger" title={t('An error occurred')}>
            {getErrorMessage(error)}
          </Alert>
        </StackItem>
      ) : null}
    </Stack>
  );
};

export default ReviewStep;
