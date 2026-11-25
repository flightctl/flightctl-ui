import * as React from 'react';

import { StepBody, StepHeader, StepHint } from '../../../guide/StepChrome';
import { useTranslation } from '../../../../../hooks/useTranslation';
import PendingDeviceListPreview from './PendingDeviceListPreview';

const FindPendingDevicesStep = ({ hasPendingDevices }: { hasPendingDevices: boolean }) => {
  const { t } = useTranslation();

  return (
    <>
      <StepHeader title={t('Find devices that need review')} />
      <StepBody>
        {hasPendingDevices
          ? t(
              'When a device boots for the first time, it appears under Device onboarding until approved. Each row shows the alias, name, request status, and when the request was submitted.',
            )
          : t(
              'When a device boots for the first time, it appears under Device onboarding until approved. The Onboarding requests list is empty right now. Once a device requests enrollment, each row will show the alias, name, request status, and when the request was submitted.',
            )}
      </StepBody>
      {hasPendingDevices ? (
        <StepHint>{t('Open the Device onboarding tab to review onboarding requests.')}</StepHint>
      ) : (
        <PendingDeviceListPreview />
      )}
    </>
  );
};

export default FindPendingDevicesStep;
