import * as React from 'react';
import { FormGroup, FormHelperText, HelperText, HelperTextItem } from '@patternfly/react-core';
import { type FormikErrors, useFormikContext } from 'formik';

import { useTranslation } from '../../../../hooks/useTranslation';
import {
  MAX_APPROVAL_WINDOW_DAYS,
  MIN_APPROVAL_WINDOW_DAYS,
  getApprovalsAvailable,
} from '../../../../utils/status/enrollmentApprovalPolicy';
import FlightCtlForm from '../../../form/FlightCtlForm';
import NumberField from '../../../form/NumberField';
import CertificateTimeline from '../CertificateTimeline';
import { type ApprovalPolicyFormValues } from '../utils';

export const limitsStepId = 'limits';

export const isLimitsStepValid = (errors: FormikErrors<ApprovalPolicyFormValues>) =>
  !errors.approvalLimit && !errors.autoApprovalWindowDays;

type LimitsStepProps = {
  /** Server-owned usage, shown read-only when editing. */
  enrollmentCount?: number;
};

const LimitsStep = ({ enrollmentCount }: LimitsStepProps) => {
  const { t } = useTranslation();
  const { values } = useFormikContext<ApprovalPolicyFormValues>();

  const limit = values.approvalLimit === '' ? undefined : Number(values.approvalLimit);
  const isZeroLimit = limit === 0;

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
      <FormGroup label={t('Approval limit')}>
        <NumberField
          name="approvalLimit"
          min={0}
          aria-label={t('Approval limit')}
          unit={t('approvals')}
          helperText={t(
            'The most requests this policy approves automatically over its lifetime. Leave empty for unlimited. Zero blocks all automatic approvals. Requests beyond the limit need manual review.',
          )}
        />
        {isZeroLimit && (
          <FormHelperText>
            <HelperText>
              <HelperTextItem variant="warning">
                {t('With a limit of zero this policy never approves requests automatically.')}
              </HelperTextItem>
            </HelperText>
          </FormHelperText>
        )}
        {usageText && (
          <FormHelperText>
            <HelperText>
              <HelperTextItem data-testid="approval-policy-usage">{usageText}</HelperTextItem>
            </HelperText>
          </FormHelperText>
        )}
      </FormGroup>
      <FormGroup label={t('Auto-approval window')}>
        <NumberField
          name="autoApprovalWindowDays"
          min={MIN_APPROVAL_WINDOW_DAYS}
          max={MAX_APPROVAL_WINDOW_DAYS}
          aria-label={t('Auto-approval window')}
          unit={t('days')}
          helperText={t(
            'Automatic approval only works for this many days after the certificate was issued ({{min}} to {{max}}). Leave empty for no window. Requests after the window need manual review.',
            { min: MIN_APPROVAL_WINDOW_DAYS, max: MAX_APPROVAL_WINDOW_DAYS },
          )}
        />
      </FormGroup>
      <FormGroup label={t('Selected certificate')}>
        <CertificateTimeline certificateName={values.certificateName} windowDays={values.autoApprovalWindowDays} />
      </FormGroup>
    </FlightCtlForm>
  );
};

export default LimitsStep;
