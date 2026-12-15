import * as React from 'react';
import { FormGroup } from '@patternfly/react-core';
import { useField } from 'formik';

import { useTranslation } from '../../../../hooks/useTranslation';
import { type TimeZoneMap, getTimeZoneLabel } from '../../../../hooks/useTimeZones';
import * as policyUtils from '../../../../utils/updatePolicy';
import { DefaultHelperText } from '../../../form/FieldHelperText';
import FormSelectTypeahead from '../../../form/FormSelectTypeahead';

export enum ScheduleBlockType {
  Download = 'download',
  Install = 'install',
}

const getIdAndFieldName = (blockType: ScheduleBlockType, idSuffix?: string | number) => {
  const fieldName = `updatePolicy.${blockType}TimeZone`;
  const id = idSuffix === undefined ? fieldName : `${fieldName}-${idSuffix}`;
  return { fieldName, id };
};

export const ReadOnlyScheduleTimeZone = ({ blockType, label }: { blockType: ScheduleBlockType; label?: string }) => {
  const { t } = useTranslation();
  const { fieldName } = getIdAndFieldName(blockType, '');
  const [{ value: timeZone }] = useField<string>({
    name: fieldName,
  });

  const timeZoneLabel = getTimeZoneLabel(timeZone, t);
  return (
    <FormGroup label={label} isStack className="fctl-policy-timezone">
      {t('Selected timezone: {{timeZone}}', { timeZone: timeZoneLabel })}
    </FormGroup>
  );
};

type ScheduleTimeZoneProps = {
  zoneItems: TimeZoneMap;
  blockType: ScheduleBlockType;
  label?: string;
  helperText?: string;
  idSuffix?: string | number;
};

const ScheduleTimeZone = ({ zoneItems, blockType, label, helperText, idSuffix }: ScheduleTimeZoneProps) => {
  const { t } = useTranslation();

  const { fieldName, id } = getIdAndFieldName(blockType, idSuffix);

  return (
    <FormGroup
      id={`form-control__${id}`}
      fieldId={`create-typeahead-select-input-${fieldName}`}
      isStack
      label={label}
      className="fctl-policy-timezone"
    >
      {helperText && <DefaultHelperText helperText={helperText} />}
      <div className="fctl-policy-timezone__zone-select">
        <FormSelectTypeahead
          name={fieldName}
          defaultId={policyUtils.localDeviceTimezone}
          items={zoneItems}
          label={label || t('Timezone')}
          placeholderText={t('Select a timezone')}
        />
      </div>
    </FormGroup>
  );
};

export default ScheduleTimeZone;
