import { type DeviceList } from '@flightctl/types';

import { useFetchPeriodically } from '../../hooks/useFetchPeriodically';
import { getApiListCount } from '../../utils/api';
import { getCertificateDevicesCountEndpoint } from '../../utils/status/devices';

/**
 * Number of devices admitted with the certificate, refreshed periodically.
 * With `flaggedOnly`, counts only the devices whose credential flag is active (not dismissed).
 * Pass `enabled = false` to skip fetching (e.g. when the user cannot list devices).
 */
export const useCertificateDeviceCount = (
  certificateName: string,
  enabled: boolean,
  flaggedOnly = false,
): [count: number | undefined, isLoading: boolean, error: unknown] => {
  const endpoint = enabled ? getCertificateDevicesCountEndpoint(certificateName, flaggedOnly) : '';
  const [deviceList, isLoading, error] = useFetchPeriodically<DeviceList>({ endpoint });
  return [endpoint ? getApiListCount(deviceList) : undefined, !!endpoint && isLoading, error];
};
