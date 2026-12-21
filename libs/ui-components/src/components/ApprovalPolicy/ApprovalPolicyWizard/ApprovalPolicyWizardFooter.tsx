import * as React from 'react';
import { type FormikErrors } from 'formik';

import { useTranslation } from '../../../hooks/useTranslation';
import FlightCtlWizardFooter from '../../common/FlightCtlWizardFooter';
import { generalStepId, isGeneralStepValid } from './steps/GeneralStep';
import { isLimitsStepValid, limitsStepId } from './steps/LimitsStep';
import { isMatchingStepValid, matchingStepId } from './steps/MatchingStep';
import { reviewStepId } from './steps/ReviewStep';
import { type ApprovalPolicyFormValues } from './utils';

const validateStep = (activeStepId: string, errors: FormikErrors<ApprovalPolicyFormValues>) => {
  if (activeStepId === generalStepId) {
    return isGeneralStepValid(errors);
  }
  if (activeStepId === matchingStepId) {
    return isMatchingStepValid(errors);
  }
  if (activeStepId === limitsStepId) {
    return isLimitsStepValid(errors);
  }
  return true;
};

const ApprovalPolicyWizardFooter = ({ isEdit }: { isEdit: boolean }) => {
  const { t } = useTranslation();
  return (
    <FlightCtlWizardFooter<ApprovalPolicyFormValues>
      firstStepId={generalStepId}
      submitStepId={reviewStepId}
      validateStep={validateStep}
      saveButtonText={isEdit ? t('Save policy') : t('Create policy')}
    />
  );
};

export default ApprovalPolicyWizardFooter;
