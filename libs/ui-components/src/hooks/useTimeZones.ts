import * as React from 'react';

import { useTranslation } from './useTranslation';
import { localDeviceTimezone } from '../utils/updatePolicy';
import type { TFunction } from 'i18next';

export type TimeZoneMap = Record<string, string>;

export const getTimeZoneLabel = (timeZone: string | undefined, t: TFunction) =>
  !timeZone || timeZone === localDeviceTimezone ? t("Device's local timezone") : timeZone;

// Hook allows us to only load the timeZones when they are being used
const useTimeZones = () => {
  const { t } = useTranslation();
  const [zones, setZones] = React.useState<TimeZoneMap>({});

  React.useEffect(() => {
    const loadZones = async () => {
      const timeZones = (await import('./timeZones')).default;

      const allTimeZOnes: TimeZoneMap = {
        [localDeviceTimezone]: getTimeZoneLabel(localDeviceTimezone, t),
      };

      const filledZones = Object.entries(timeZones).reduce((finalMap, [name, offset]) => {
        finalMap[name] = `(GMT ${offset}) ${name}`;
        return finalMap;
      }, allTimeZOnes);

      setZones(filledZones);
    };
    void loadZones();
  }, [t]);

  return zones;
};

export default useTimeZones;
