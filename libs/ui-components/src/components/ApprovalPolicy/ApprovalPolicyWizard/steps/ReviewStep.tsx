import * as React from 'react';
import {
  Alert,
  CodeBlock,
  CodeBlockCode,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Label,
  LabelGroup,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import { useFormikContext } from 'formik';

import { useTranslation } from '../../../../hooks/useTranslation';
import { getErrorMessage } from '../../../../utils/error';
import { ReviewCard, ReviewLabelSection } from '../../../Device/EditDeviceWizard/ReviewStepSections';
import CertificateTimeline from '../CertificateTimeline';
import { useSelectedCertificate } from '../useSelectedCertificate';
import { type ApprovalPolicyFormValues } from '../utils';

export const reviewStepId = 'review';

const ReviewStep = ({ error }: { error?: unknown }) => {
  const { t } = useTranslation();
  const { values } = useFormikContext<ApprovalPolicyFormValues>();
  const certificate = useSelectedCertificate(values.certificateName);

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
      <ReviewCard title={t('Approval rules and labels')}>
        <DescriptionList isHorizontal isCompact>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Matching expression')}</DescriptionListTerm>
            <DescriptionListDescription>
              <CodeBlock>
                <CodeBlockCode>{values.matchExpression.trim()}</CodeBlockCode>
              </CodeBlock>
            </DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('TPM verification')}</DescriptionListTerm>
            <DescriptionListDescription>
              {values.requireTPMVerification ? t('Required') : t('Not required')}
            </DescriptionListDescription>
          </DescriptionListGroup>
          <ReviewLabelSection sectionId="device-labels" title={t('Fixed device labels')} labels={values.deviceLabels} />
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Allowed incoming label keys')}</DescriptionListTerm>
            <DescriptionListDescription>
              {values.allowedIncomingLabels.length > 0 ? (
                <LabelGroup>
                  {values.allowedIncomingLabels.map((key) => (
                    <Label key={key}>{key}</Label>
                  ))}
                </LabelGroup>
              ) : (
                t('None')
              )}
            </DescriptionListDescription>
          </DescriptionListGroup>
        </DescriptionList>
      </ReviewCard>
      <ReviewCard title={t('Limits and window')}>
        <DescriptionList isHorizontal isCompact>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Automatic approval limit')}</DescriptionListTerm>
            <DescriptionListDescription>
              {values.approvalLimit === '' ? t('Unlimited') : values.approvalLimit}
            </DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>{t('Auto-approval window (days)')}</DescriptionListTerm>
            <DescriptionListDescription>
              {values.autoApprovalWindowDays === '' ? t('Certificate validity period') : values.autoApprovalWindowDays}
            </DescriptionListDescription>
          </DescriptionListGroup>
          <CertificateTimeline certificate={certificate} windowDays={values.autoApprovalWindowDays} />
        </DescriptionList>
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
