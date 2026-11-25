import * as React from 'react';
import { Content, Stack, StackItem } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';
import DeviceOnboardingLayout from './DeviceOnboardingLayout';
import EnrollmentRequestList from './EnrollmentRequestList';

/** URL query param for Devices page top-level Device onboarding tab. */
export const DEVICES_ONBOARDING_TAB = 'onboarding';

type DeviceOnboardingPanelProps = {
  refetchDevices?: VoidFunction;
  isStandalone?: boolean;
};

const DeviceOnboardingPanel = ({ refetchDevices, isStandalone }: DeviceOnboardingPanelProps) => {
  const { t } = useTranslation();

  return (
    <DeviceOnboardingLayout isStandalonePage={isStandalone} requestsStayOnDevices={!isStandalone}>
      <Stack hasGutter>
        <StackItem className="pf-v6-u-pt-lg">
          <Content component="p">{t('See why each request was approved, rejected, or needs review.')}</Content>
        </StackItem>
        <StackItem>
          <EnrollmentRequestList refetchDevices={refetchDevices} />
        </StackItem>
      </Stack>
    </DeviceOnboardingLayout>
  );
};

export default DeviceOnboardingPanel;
