import * as React from 'react';
import {
  Alert,
  Button,
  Checkbox,
  CodeBlock,
  CodeBlockCode,
  Divider,
  Flex,
  FlexItem,
  FormGroup,
  FormSection,
  Label,
  Split,
  SplitItem,
  Stack,
  StackItem,
  type Weekday,
} from '@patternfly/react-core';
import { FieldArray, useField, useFormikContext } from 'formik';
import type { TFunction } from 'i18next';
import { MinusCircleIcon } from '@patternfly/react-icons/dist/js/icons/minus-circle-icon';
import { OutlinedClockIcon } from '@patternfly/react-icons/dist/js/icons/outlined-clock-icon';
import { PlusCircleIcon } from '@patternfly/react-icons/dist/js/icons/plus-circle-icon';

import { useTranslation } from '../../../../hooks/useTranslation';
import useTimeZones, { type TimeZoneMap, getTimeZoneLabel } from '../../../../hooks/useTimeZones';
import * as policyUtils from '../../../../utils/updatePolicy';
import { type FleetFormValues, type UpdatePolicyForm } from '../../../../types/deviceSpec';
import { FormGroupWithHelperText } from '../../../common/WithHelperText';
import { CheckboxFieldGroupValidation } from '../../../form/CheckboxField';
import FormSelectTypeahead from '../../../form/FormSelectTypeahead';
import RadioField from '../../../form/RadioField';
import TextField from '../../../form/TextField';
import ErrorHelperText, { DefaultHelperText } from '../../../form/FieldHelperText';
import { getOneTimeWindowTimeZone, getUpdatePolicyValues } from '../fleetSpecUtils';
import ExpandableFormCard from './ExpandableFormCard';
import OneTimeWindowsSection from './OneTimeWindowsSection';
import ScheduleTimeZone, { ReadOnlyScheduleTimeZone, ScheduleBlockType } from './ScheduleTimeZone';

import './UpdateStepUpdatePolicy.css';

/** Frequency + weekdays for one schedule block. */
const BlockFrequencyFields = ({
  blockType,
  updatePolicy,
  isReadOnly,
  weekDayError,
}: {
  blockType: ScheduleBlockType;
  updatePolicy: UpdatePolicyForm;
  isReadOnly?: boolean;
  weekDayError?: string[] | string | Weekday;
}) => {
  const { t } = useTranslation();
  const { setFieldValue } = useFormikContext<FleetFormValues>();

  const modeName =
    blockType === ScheduleBlockType.Download ? 'updatePolicy.downloadScheduleMode' : 'updatePolicy.installScheduleMode';
  const weekDaysName =
    blockType === ScheduleBlockType.Download ? 'updatePolicy.downloadWeekDays' : 'updatePolicy.installWeekDays';
  const scheduleMode =
    blockType === ScheduleBlockType.Download ? updatePolicy.downloadScheduleMode : updatePolicy.installScheduleMode;
  const isWeekly = scheduleMode === policyUtils.UpdateScheduleMode.Weekly;
  const isDiffer = updatePolicy.downloadAndInstallDiffer;
  const selectedDays =
    (blockType === ScheduleBlockType.Download ? updatePolicy.downloadWeekDays : updatePolicy.installWeekDays) || [];

  const onSelectMode = (mode: unknown) => {
    if (!isDiffer) {
      setFieldValue('updatePolicy.installScheduleMode', mode);
    }
    if (mode === policyUtils.UpdateScheduleMode.Weekly && selectedDays.every(Boolean)) {
      const cleared = [false, false, false, false, false, false, false];
      setFieldValue(weekDaysName, cleared);
      if (!isDiffer) {
        setFieldValue('updatePolicy.installWeekDays', cleared);
      }
    }
  };

  return (
    <Stack hasGutter className="fctl-recurring-schedule__decisions">
      <StackItem>
        <FormGroupWithHelperText
          isRequired
          label={t('Frequency')}
          content={t('How often this window repeats. Choose weekly to pick specific days.')}
        >
          <Flex
            alignItems={{ default: 'alignItemsCenter' }}
            gap={{ default: 'gapMd' }}
            className="fctl-recurring-schedule__frequency"
          >
            <FlexItem>
              <RadioField
                id={`${blockType}-frequency-daily`}
                name={modeName}
                label={t('Daily')}
                checkedValue={policyUtils.UpdateScheduleMode.Daily}
                onChangeCustom={onSelectMode}
                isDisabled={isReadOnly}
              />
            </FlexItem>
            <FlexItem>
              <RadioField
                id={`${blockType}-frequency-weekly`}
                name={modeName}
                label={t('Weekly')}
                checkedValue={policyUtils.UpdateScheduleMode.Weekly}
                onChangeCustom={onSelectMode}
                isDisabled={isReadOnly}
              />
            </FlexItem>
          </Flex>
        </FormGroupWithHelperText>
      </StackItem>

      {isWeekly && (
        <StackItem>
          <FormGroupWithHelperText
            isRequired
            label={t('Days of the week')}
            content={t('Updates may start on the selected days during the time window below.')}
          >
            <FieldArray name={weekDaysName}>
              {() => (
                <>
                  <Flex
                    gap={{ default: 'gapMd' }}
                    flexWrap={{ default: 'wrap' }}
                    className="fctl-recurring-schedule__weekdays"
                  >
                    {([t('Sun'), t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat')] as const).map(
                      (label, dayIndex) => (
                        <FlexItem key={label}>
                          <CheckboxFieldGroupValidation
                            name={`${weekDaysName}[${dayIndex}]`}
                            label={label}
                            onChangeCustom={(checked) => {
                              if (!isDiffer) {
                                setFieldValue(`updatePolicy.installWeekDays[${dayIndex}]`, checked);
                              }
                            }}
                            isDisabled={isReadOnly}
                          />
                        </FlexItem>
                      ),
                    )}
                  </Flex>
                  <ErrorHelperText error={weekDayError} />
                </>
              )}
            </FieldArray>
          </FormGroupWithHelperText>
        </StackItem>
      )}
    </Stack>
  );
};

type ScheduleBlockProps = {
  updatePolicy: UpdatePolicyForm;
  blockType: ScheduleBlockType;
  weekDayError?: string[] | string | Weekday;
  isReadOnly?: boolean;
};

const ScheduleBlock = ({ blockType, updatePolicy, weekDayError, isReadOnly }: ScheduleBlockProps) => {
  const { t } = useTranslation();
  const { setFieldValue } = useFormikContext<FleetFormValues>();

  let ariaLabel: string;
  let helperContent: string;

  switch (blockType) {
    case ScheduleBlockType.Download:
      {
        if (updatePolicy.downloadAndInstallDiffer) {
          ariaLabel = t('Download start');
          helperContent = t('When devices may start downloading. The end time is start + grace duration.');
        } else {
          ariaLabel = t('Start time');
          helperContent = t(
            'When devices may start downloading and installing. The end time is start + grace duration.',
          );
        }
      }

      break;
    case ScheduleBlockType.Install:
      ariaLabel = t('Install start');
      helperContent = t('When devices may start installing. The end time is start + grace duration.');
      break;
  }

  const selectableTimes = React.useMemo(() => policyUtils.getSelectableTimes(), []);

  const isValidTypedItem = React.useCallback((value: string) => policyUtils.valid24HourClockRegExp.test(value), []);

  const transformTypedItem = React.useCallback((time: string) => {
    if (policyUtils.formatted24HourClockRegExp.test(time)) {
      return time;
    }

    const match = time.match(/^(\d{1,2})?:?(\d{2})?$/);
    return match ? `${policyUtils.formatTimePart(match[1])}:${match[2]}` : policyUtils.defaultStartTime;
  }, []);

  const enableRecurringSchedule = () => {
    if (blockType === ScheduleBlockType.Download && !updatePolicy.downloadCron) {
      void setFieldValue('updatePolicy.downloadCron', policyUtils.getDefaultUpdateCron());
    }
    if (blockType === ScheduleBlockType.Install && !updatePolicy.installCron) {
      void setFieldValue('updatePolicy.installCron', policyUtils.getDefaultUpdateCron());
    }
  };

  const startsAt =
    blockType === ScheduleBlockType.Download ? updatePolicy.downloadStartsAt : updatePolicy.installStartsAt;
  const startGraceDuration =
    blockType === ScheduleBlockType.Download
      ? updatePolicy.downloadStartGraceDuration
      : updatePolicy.installStartGraceDuration;
  const derivedEnd = policyUtils.getEndTime(startsAt || policyUtils.defaultStartTime, startGraceDuration);

  return (
    <Stack hasGutter>
      <StackItem>
        <BlockFrequencyFields
          blockType={blockType}
          updatePolicy={updatePolicy}
          weekDayError={weekDayError}
          isReadOnly={isReadOnly}
        />
      </StackItem>
      <StackItem>
        <FormGroupWithHelperText isRequired label={ariaLabel} content={helperContent}>
          <Flex
            alignItems={{ default: 'alignItemsCenter' }}
            gap={{ default: 'gapSm' }}
            className="fctl-recurring-schedule__time-row"
          >
            <FlexItem>
              <FormSelectTypeahead
                name={`updatePolicy.${blockType}StartsAt`}
                label={ariaLabel}
                placeholderText={t('Start (hh:mm)', { nsSeparator: '|' })}
                defaultId={policyUtils.defaultStartTime}
                items={selectableTimes}
                isValidTypedItem={isValidTypedItem}
                transformTypedItem={transformTypedItem}
                onChangeCustom={enableRecurringSchedule}
                isDisabled={isReadOnly}
              />
            </FlexItem>
            <FlexItem className="fctl-recurring-schedule__time-sep">{t('to')}</FlexItem>
            <FlexItem>{derivedEnd}</FlexItem>
          </Flex>
        </FormGroupWithHelperText>
      </StackItem>
      <StackItem>
        <FormGroup isRequired label={t('Start grace duration')}>
          <TextField
            name={`updatePolicy.${blockType}StartGraceDuration`}
            label={t('Start grace duration')}
            helperText={t(
              'How long after the start time devices may still begin. End time above updates from start + grace.',
            )}
            isRequired
            isDisabled={isReadOnly}
            placeholder={t('e.g. 30m, 2h')}
          />
        </FormGroup>
      </StackItem>
    </Stack>
  );
};
const scheduleModeChip = (mode: UpdatePolicyForm['downloadScheduleMode'], t: TFunction) =>
  mode === policyUtils.UpdateScheduleMode.Weekly ? t('Weekly') : t('Daily');

/** Frequency chips for the recurring card header — avoid opaque "Mixed". */
const recurringModeChips = (updatePolicy: UpdatePolicyForm, t: TFunction) => {
  if (
    (updatePolicy.downloadCron && !policyUtils.isUiSupportedCron(updatePolicy.downloadCron)) ||
    (updatePolicy.installCron && !policyUtils.isUiSupportedCron(updatePolicy.installCron))
  ) {
    return [t('Custom')];
  }
  if (!updatePolicy.downloadCron && updatePolicy.installCron) {
    return [scheduleModeChip(updatePolicy.installScheduleMode, t)];
  }
  if (
    updatePolicy.downloadAndInstallDiffer &&
    updatePolicy.installCron &&
    updatePolicy.downloadScheduleMode !== updatePolicy.installScheduleMode
  ) {
    return [
      `${t('Download')}: ${scheduleModeChip(updatePolicy.downloadScheduleMode, t)}`,
      `${t('Install')}: ${scheduleModeChip(updatePolicy.installScheduleMode, t)}`,
    ];
  }
  return [scheduleModeChip(updatePolicy.downloadScheduleMode, t)];
};

const timezoneSummaryLabel = (timeZone: string, t: TFunction) =>
  timeZone === policyUtils.localDeviceTimezone ? t('Device local') : timeZone;

const UnsupportedCronBlock = ({
  label,
  at,
  startGraceDuration,
  timeZone,
}: {
  label: string;
  at: string;
  startGraceDuration?: string;
  timeZone?: string;
}) => {
  const { t } = useTranslation();
  const timeZoneLabel = getTimeZoneLabel(timeZone, t);
  const grace = policyUtils.isPositiveDuration(startGraceDuration) ? startGraceDuration : undefined;

  return (
    <Stack hasGutter>
      <StackItem>
        <FormGroup label={label}>
          <CodeBlock>
            <CodeBlockCode>{at}</CodeBlockCode>
          </CodeBlock>
        </FormGroup>
      </StackItem>
      <StackItem>
        <DefaultHelperText
          helperText={
            <span>
              {t('Timezone')}: {timeZoneLabel}
              {grace ? ` ${t('Grace')}: ${grace}` : ''}
            </span>
          }
        />
      </StackItem>
    </Stack>
  );
};

const GlobalTimezoneSection = ({ zoneItems, isReadOnly }: { zoneItems: TimeZoneMap; isReadOnly?: boolean }) => {
  const { t } = useTranslation();
  const {
    values: { updatePolicy },
    setFieldValue,
  } = useFormikContext<FleetFormValues>();
  const [isExpanded, setIsExpanded] = React.useState(true);
  const sameForDownloadAndInstall = !updatePolicy.timeZonesDiffer;

  React.useEffect(() => {
    if (!updatePolicy.timeZonesDiffer && updatePolicy.installTimeZone !== updatePolicy.downloadTimeZone) {
      void setFieldValue('updatePolicy.installTimeZone', updatePolicy.downloadTimeZone);
    }
  }, [updatePolicy.timeZonesDiffer, updatePolicy.downloadTimeZone, updatePolicy.installTimeZone, setFieldValue]);

  const downloadSummary = timezoneSummaryLabel(updatePolicy.downloadTimeZone, t);
  const installSummary = timezoneSummaryLabel(updatePolicy.installTimeZone, t);
  const headerActions = sameForDownloadAndInstall ? (
    <Label isCompact color="grey" icon={<OutlinedClockIcon />}>
      {downloadSummary}
    </Label>
  ) : (
    <>
      <Label isCompact color="grey" icon={<OutlinedClockIcon />}>
        {t('Download')}: {downloadSummary}
      </Label>
      <Label isCompact color="grey" icon={<OutlinedClockIcon />}>
        {t('Install')}: {installSummary}
      </Label>
    </>
  );

  return (
    <ExpandableFormCard
      title={t('Timezone')}
      isExpanded={isExpanded}
      onToggle={() => setIsExpanded((value) => !value)}
      expandLabel={t('Expand timezone')}
      collapseLabel={t('Collapse timezone')}
      headerActions={headerActions}
    >
      <Stack hasGutter>
        <StackItem>
          <Checkbox
            id="updatePolicy.timeZonesSame"
            isChecked={sameForDownloadAndInstall}
            isDisabled={isReadOnly}
            onChange={(_, checked) => {
              void setFieldValue('updatePolicy.timeZonesDiffer', !checked);
              if (checked) {
                void setFieldValue('updatePolicy.installTimeZone', updatePolicy.downloadTimeZone);
              }
            }}
            label={t('Use the same timezone for downloading and installing updates')}
          />
        </StackItem>
        <StackItem>
          {isReadOnly ? (
            <ReadOnlyScheduleTimeZone
              blockType={ScheduleBlockType.Download}
              label={sameForDownloadAndInstall ? undefined : t('Download timezone')}
            />
          ) : (
            <ScheduleTimeZone
              zoneItems={zoneItems}
              blockType={ScheduleBlockType.Download}
              label={sameForDownloadAndInstall ? undefined : t('Download timezone')}
              helperText={
                sameForDownloadAndInstall
                  ? t('Applies to recurring and one-time windows. Override on an individual window only when needed.')
                  : undefined
              }
            />
          )}
        </StackItem>
        {!sameForDownloadAndInstall && (
          <StackItem>
            {isReadOnly ? (
              <ReadOnlyScheduleTimeZone blockType={ScheduleBlockType.Install} label={t('Install timezone')} />
            ) : (
              <ScheduleTimeZone
                zoneItems={zoneItems}
                blockType={ScheduleBlockType.Install}
                label={t('Install timezone')}
              />
            )}
          </StackItem>
        )}
      </Stack>
    </ExpandableFormCard>
  );
};

const RecurringScheduleCard = ({ isReadOnly }: { isReadOnly?: boolean }) => {
  const { t } = useTranslation();
  const {
    values: { updatePolicy },
    errors,
    setFieldValue,
  } = useFormikContext<FleetFormValues>();

  const [isExpanded, setIsExpanded] = React.useState(true);

  const hasDownload = Boolean(updatePolicy.downloadCron);
  const hasInstall = Boolean(updatePolicy.installCron);
  if (!hasDownload && !hasInstall) {
    return null;
  }

  // Without split schedules the install cron is absent by design (it shares the download one).
  const hasOnlyOneSide = updatePolicy.downloadAndInstallDiffer && hasDownload !== hasInstall;
  const downloadUnsupported = hasDownload && !policyUtils.isUiSupportedCron(updatePolicy.downloadCron);
  const installUnsupported = hasInstall && !policyUtils.isUiSupportedCron(updatePolicy.installCron);
  const hasUnsupportedCron = downloadUnsupported || installUnsupported;
  const recurringReadOnly = hasOnlyOneSide || hasUnsupportedCron;
  const timeZonesDiffer = updatePolicy.timeZonesDiffer;
  const sameSchedules = !updatePolicy.downloadAndInstallDiffer;
  const modeChips = recurringModeChips(updatePolicy, t);
  const downloadTzChip = timezoneSummaryLabel(updatePolicy.downloadTimeZone, t);
  const installTzChip = timezoneSummaryLabel(updatePolicy.installTimeZone, t);

  const clearRecurring = () => {
    const downloadTimeZone = getOneTimeWindowTimeZone(updatePolicy, 'download');
    const installTimeZone = getOneTimeWindowTimeZone(updatePolicy, 'install');
    void setFieldValue('updatePolicy', {
      ...getUpdatePolicyValues(undefined),
      isCustomized: updatePolicy.isCustomized,
      downloadOneTimeWindows: updatePolicy.downloadOneTimeWindows,
      installOneTimeWindows: updatePolicy.installOneTimeWindows,
      downloadTimeZone,
      installTimeZone,
      timeZonesDiffer: downloadTimeZone !== installTimeZone,
    });
    setIsExpanded(false);
  };

  return (
    <FormSection>
      <Split hasGutter>
        <SplitItem isFilled>
          <ExpandableFormCard
            title={t('Recurring schedule')}
            isExpanded={isExpanded}
            onToggle={() => setIsExpanded((value) => !value)}
            expandLabel={t('Expand recurring schedule')}
            collapseLabel={t('Collapse recurring schedule')}
            headerActions={
              <>
                {modeChips.map((chip) => (
                  <Label key={chip} isCompact variant="filled" color="purple">
                    {chip}
                  </Label>
                ))}
                {!timeZonesDiffer ? (
                  <Label isCompact color="grey" icon={<OutlinedClockIcon />}>
                    {downloadTzChip}
                  </Label>
                ) : (
                  <>
                    <Label isCompact color="grey" icon={<OutlinedClockIcon />}>
                      {t('Download')}: {downloadTzChip}
                    </Label>
                    <Label isCompact color="grey" icon={<OutlinedClockIcon />}>
                      {t('Install')}: {installTzChip}
                    </Label>
                  </>
                )}
              </>
            }
          >
            {recurringReadOnly ? (
              <Stack hasGutter>
                <StackItem>
                  <Alert variant="info" isInline title={t('Recurring schedule (read-only)')}>
                    {hasUnsupportedCron
                      ? t(
                          'This recurring schedule uses a cron expression that is neither Daily nor Weekly. It is read-only. Remove it here, or edit the fleet YAML.',
                        )
                      : t(
                          'The recurring schedule has only one of the download and update windows and it cannot be managed by the UI. Remove it here, or edit the fleet YAML.',
                        )}
                  </Alert>
                </StackItem>
                {hasDownload && (
                  <StackItem>
                    {downloadUnsupported ? (
                      <UnsupportedCronBlock
                        label={t('Download schedule (cron)')}
                        at={updatePolicy.downloadCron || ''}
                        startGraceDuration={updatePolicy.downloadStartGraceDuration}
                        timeZone={updatePolicy.downloadTimeZone}
                      />
                    ) : (
                      <ScheduleBlock
                        blockType={ScheduleBlockType.Download}
                        updatePolicy={updatePolicy}
                        weekDayError={errors.updatePolicy?.downloadWeekDays}
                        isReadOnly
                      />
                    )}
                  </StackItem>
                )}
                {hasDownload && hasInstall && <Divider />}
                {hasInstall && (
                  <StackItem>
                    {installUnsupported ? (
                      <UnsupportedCronBlock
                        label={t('Install schedule (cron)')}
                        at={updatePolicy.installCron || ''}
                        startGraceDuration={updatePolicy.installStartGraceDuration}
                        timeZone={updatePolicy.installTimeZone}
                      />
                    ) : (
                      <ScheduleBlock
                        blockType={ScheduleBlockType.Install}
                        updatePolicy={updatePolicy}
                        weekDayError={errors.updatePolicy?.installWeekDays}
                        isReadOnly
                      />
                    )}
                  </StackItem>
                )}
              </Stack>
            ) : (
              <Stack hasGutter>
                <StackItem>
                  <Checkbox
                    id="updatePolicy.schedulesSame"
                    isChecked={sameSchedules}
                    isDisabled={isReadOnly}
                    onChange={(_, checked) => {
                      void setFieldValue('updatePolicy.downloadAndInstallDiffer', !checked);
                      if (!checked) {
                        void setFieldValue('updatePolicy.installCron', updatePolicy.downloadCron);
                        void setFieldValue('updatePolicy.installStartsAt', updatePolicy.downloadStartsAt);
                        void setFieldValue(
                          'updatePolicy.installStartGraceDuration',
                          updatePolicy.downloadStartGraceDuration,
                        );
                        void setFieldValue('updatePolicy.installScheduleMode', updatePolicy.downloadScheduleMode);
                        void setFieldValue('updatePolicy.installWeekDays', [...updatePolicy.downloadWeekDays]);
                      }
                    }}
                    label={t('Use the same schedule for downloading and installing updates')}
                  />
                </StackItem>
                <StackItem>
                  <ScheduleBlock
                    blockType={ScheduleBlockType.Download}
                    updatePolicy={updatePolicy}
                    weekDayError={errors.updatePolicy?.downloadWeekDays}
                    isReadOnly={isReadOnly}
                  />
                </StackItem>
                {updatePolicy.downloadAndInstallDiffer && (
                  <>
                    <Divider />
                    <StackItem>
                      <ScheduleBlock
                        blockType={ScheduleBlockType.Install}
                        updatePolicy={updatePolicy}
                        weekDayError={errors.updatePolicy?.installWeekDays}
                        isReadOnly={isReadOnly}
                      />
                    </StackItem>
                  </>
                )}
              </Stack>
            )}
          </ExpandableFormCard>
        </SplitItem>
        {!isReadOnly && (
          <SplitItem>
            <Button
              aria-label={t('Remove recurring schedule')}
              variant="link"
              isDanger
              icon={<MinusCircleIcon />}
              iconPosition="start"
              onClick={clearRecurring}
            />
          </SplitItem>
        )}
      </Split>
    </FormSection>
  );
};

const windowRequiredMessage = (t: TFunction) =>
  t('Add a recurring or one-time window, or turn off Set maintenance windows.');

const hasActiveOneTimeWindow = (updatePolicy: UpdatePolicyForm) => {
  const downloadActive = (updatePolicy.downloadOneTimeWindows || []).some(
    (window) =>
      !policyUtils.isOneTimeWindowExpired(
        window.date,
        window.startsAt,
        window.startGraceDuration,
        getOneTimeWindowTimeZone(updatePolicy, 'download', window),
      ),
  );
  if (downloadActive) {
    return true;
  }
  return (updatePolicy.installOneTimeWindows || []).some(
    (window) =>
      !policyUtils.isOneTimeWindowExpired(
        window.date,
        window.startsAt,
        window.startGraceDuration,
        getOneTimeWindowTimeZone(updatePolicy, 'install', window),
      ),
  );
};

const UpdateStepUpdatePolicy = ({ isReadOnly }: { isReadOnly?: boolean }) => {
  const { t } = useTranslation();
  const {
    values: { updatePolicy },
    setFieldValue,
    setFieldError,
  } = useFormikContext<FleetFormValues>();
  const [, updatePolicyMeta] = useField('updatePolicy');
  const zoneItems = useTimeZones();

  const hasRecurring = policyUtils.hasRecurringSchedule(updatePolicy);
  const hasWindow = hasRecurring || hasActiveOneTimeWindow(updatePolicy);
  const requiredMessage = windowRequiredMessage(t);

  // Keep the object-level "need a window" error in sync on add/remove without waiting for blur.
  React.useEffect(() => {
    if (!updatePolicy.isCustomized) {
      return;
    }
    if (!hasWindow) {
      if (updatePolicyMeta.error !== requiredMessage) {
        setFieldError('updatePolicy', requiredMessage);
      }
      return;
    }
    if (typeof updatePolicyMeta.error === 'string') {
      setFieldError('updatePolicy', undefined);
    }
  }, [updatePolicy.isCustomized, hasWindow, requiredMessage, updatePolicyMeta.error, setFieldError]);

  const addRecurring = () => {
    const startsAt = updatePolicy.downloadStartsAt || policyUtils.defaultStartTime;
    void setFieldValue('updatePolicy', {
      ...updatePolicy,
      downloadCron: policyUtils.getDefaultUpdateCron(),
      downloadStartGraceDuration: '30m',
      installCron: policyUtils.getDefaultUpdateCron(),
      installStartsAt: startsAt,
      installStartGraceDuration: '30m',
    });
  };

  const addOneTimeWindow = () => {
    void setFieldValue('updatePolicy', {
      ...updatePolicy,
      downloadOneTimeWindows: [...(updatePolicy.downloadOneTimeWindows || []), policyUtils.createEmptyOneTimeWindow()],
      installOneTimeWindows: [...(updatePolicy.installOneTimeWindows || []), policyUtils.createEmptyOneTimeWindow()],
    });
  };

  return (
    <Stack hasGutter>
      <StackItem>
        <GlobalTimezoneSection zoneItems={zoneItems} isReadOnly={isReadOnly} />
      </StackItem>

      {typeof updatePolicyMeta.error === 'string' && (
        <StackItem>
          <ErrorHelperText meta={updatePolicyMeta} touchRequired={false} />
        </StackItem>
      )}

      <StackItem>
        <RecurringScheduleCard isReadOnly={isReadOnly} />
      </StackItem>

      <StackItem>
        <OneTimeWindowsSection zoneItems={zoneItems} isReadOnly={isReadOnly} />
      </StackItem>

      {!isReadOnly && (
        <StackItem>
          <FormSection>
            <Flex
              alignItems={{ default: 'alignItemsCenter' }}
              gap={{ default: 'gapMd' }}
              flexWrap={{ default: 'wrap' }}
            >
              {!hasRecurring && (
                <Button variant="secondary" icon={<PlusCircleIcon />} iconPosition="start" onClick={addRecurring}>
                  {t('Add recurring schedule')}
                </Button>
              )}
              <Button variant="link" icon={<PlusCircleIcon />} iconPosition="start" onClick={addOneTimeWindow}>
                {t('Add one-time window')}
              </Button>
            </Flex>
          </FormSection>
        </StackItem>
      )}
    </Stack>
  );
};

export default UpdateStepUpdatePolicy;
