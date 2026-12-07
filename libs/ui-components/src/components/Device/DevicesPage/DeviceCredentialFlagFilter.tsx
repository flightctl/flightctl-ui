import * as React from 'react';
import { ToggleGroup, ToggleGroupItem } from '@patternfly/react-core';

import { useTranslation } from '../../../hooks/useTranslation';
import {
  CredentialFlagState,
  type DeviceTextFilterKey,
  FilterSearchParams,
  isCredentialFlagState,
} from '../../../utils/status/devices';

type DeviceCredentialFlagFilterProps = {
  textFilters: Partial<Record<DeviceTextFilterKey, string>>;
  setTextFilter: (key: DeviceTextFilterKey, value: string) => void;
};

/**
 * Finds devices admitted with a revoked enrollment credential: devices whose flag still needs review
 * (active), or whose flag was reviewed and dismissed, kept for audit (dismissed).
 */
const DeviceCredentialFlagFilter = ({ textFilters, setTextFilter }: DeviceCredentialFlagFilterProps) => {
  const { t } = useTranslation();
  const selected = textFilters[FilterSearchParams.CredentialFlag];
  const current = isCredentialFlagState(selected) ? selected : undefined;

  const toggle = (state: CredentialFlagState) =>
    setTextFilter(FilterSearchParams.CredentialFlag, current === state ? '' : state);

  return (
    <ToggleGroup aria-label={t('Revoked enrollment credential')} data-testid="device-credential-flag-filter">
      <ToggleGroupItem
        text={t('Revoked credential')}
        buttonId="credential-flag-active"
        isSelected={current === CredentialFlagState.Active}
        onChange={() => toggle(CredentialFlagState.Active)}
      />
      <ToggleGroupItem
        text={t('Flag dismissed')}
        buttonId="credential-flag-dismissed"
        isSelected={current === CredentialFlagState.Dismissed}
        onChange={() => toggle(CredentialFlagState.Dismissed)}
      />
    </ToggleGroup>
  );
};

export default DeviceCredentialFlagFilter;
