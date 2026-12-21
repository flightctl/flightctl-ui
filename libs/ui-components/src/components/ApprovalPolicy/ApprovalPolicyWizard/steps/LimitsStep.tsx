import * as React from 'react';
import { DescriptionList, FormGroup, FormHelperText, HelperText, HelperTextItem } from '@patternfly/react-core';
import { type FormikErrors, useFormikContext } from 'formik';

import { useTranslation } from '../../../../hooks/useTranslation';
import {
  MAX_APPROVAL_WINDOW_DAYS,
  MIN_APPROVAL_WINDOW_DAYS,
  getApprovalsAvailable,
} from '../../../../utils/status/enrollmentApprovalPolicy';
import { getMaxApprovalWindowDays } from '../../../../utils/status/certificateSigningRequest';
import FlightCtlForm from '../../../form/FlightCtlForm';
import NumberField from '../../../form/NumberField';
import CertificateTimeline from '../CertificateTimeline';
import { useSelectedCertificate } from '../useSelectedCertificate';
import { type ApprovalPolicyFormValues } from '../utils';

export const limitsStepId = 'limits';

export const isLimitsStepValid = (errors: FormikErrors<ApprovalPolicyFormValues>) =>
  !errors.approvalLimit && !errors.autoApprovalWindowDays;

type LimitsStepProps = {
  /** Server-owned usage, shown read-only when editing. Undefined when creating a policy. */
  enrollmentCount?: number;
};

const LimitsStep = ({ enrollmentCount }: LimitsStepProps) => {
  const { t } = useTranslation();
  const { values, validateForm } = useFormikContext<ApprovalPolicyFormValues>();
  const certificate = useSelectedCertificate(values.certificateName);
  const maxWindowDays = certificate[0] ? getMaxApprovalWindowDays(certificate[0]) : undefined;

  // The limit depends on the selected certificate, which loads after the value may already be set.
  // Validate the whole form: validating only this field would run just `validateWindow` and drop schema errors.
  React.useEffect(() => {
    void validateForm();
  }, [maxWindowDays, validateForm]);

  const validateWindow = (value: number | '') =>
    value !== '' && maxWindowDays !== undefined && Number(value) > maxWindowDays
      ? t('The window cannot go past the certificate expiry (maximum {{max}}).', { max: maxWindowDays })
      : undefined;

  const limit = values.approvalLimit === '' ? undefined : Number(values.approvalLimit);

  let usageText: string | undefined;
  if (enrollmentCount !== undefined) {
    const available = getApprovalsAvailable(enrollmentCount, limit);
    usageText =
      available === undefined
        ? t('{{count}} approved so far. Unlimited approvals available.', { count: enrollmentCount })
        : t('{{count}} approved so far. {{available}} approvals available.', { count: enrollmentCount, available });
  }

  return (
    <FlightCtlForm>
      <FormGroup label={t('Automatic approval limit')}>
        <NumberField
          name="approvalLimit"
          min={0}
          inputAriaLabel={t('Automatic approval limit')}
          unit={t('approvals')}
          helperText={t(
            'Leave blank for unlimited. Enter 0 to block automatic approval. This limit applies to the policy, not the certificate.',
          )}
        />
        {limit === 0 && (
          <FormHelperText>
            <HelperText isLiveRegion>
              <HelperTextItem variant="warning">
                {t('With a limit of zero this policy never approves requests automatically.')}
              </HelperTextItem>
            </HelperText>
          </FormHelperText>
        )}
        {usageText && (
          <FormHelperText>
            <HelperText isLiveRegion>
              <HelperTextItem data-testid="approval-policy-usage">{usageText}</HelperTextItem>
            </HelperText>
          </FormHelperText>
        )}
      </FormGroup>
      <FormGroup label={t('Auto-approval window (days)')}>
        <NumberField
          name="autoApprovalWindowDays"
          min={MIN_APPROVAL_WINDOW_DAYS}
          max={MAX_APPROVAL_WINDOW_DAYS}
          inputAriaLabel={t('Auto-approval window (days)')}
          unit={t('days')}
          validate={validateWindow}
          helperText={t(
            'The number of days after the certificate is issued during which this policy can automatically approve requests. Leave blank to use the certificate validity period.',
          )}
        />
      </FormGroup>
      <FormGroup label={t('Selected certificate')}>
        <DescriptionList isHorizontal isCompact data-testid="approval-policy-certificate-timeline">
          <CertificateTimeline certificate={certificate} windowDays={values.autoApprovalWindowDays} />
        </DescriptionList>
      </FormGroup>
    </FlightCtlForm>
  );
};

export default LimitsStep;
