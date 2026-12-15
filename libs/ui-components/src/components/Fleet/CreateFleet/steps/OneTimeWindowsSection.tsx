import * as React from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Flex,
  FlexItem,
  FormGroup,
  FormSection,
  Label,
  Split,
  SplitItem,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import { setIn, useField, useFormikContext } from 'formik';
import { MinusCircleIcon } from '@patternfly/react-icons/dist/js/icons/minus-circle-icon';
import { OutlinedClockIcon } from '@patternfly/react-icons/dist/js/icons/outlined-clock-icon';

import { useTranslation } from '../../../../hooks/useTranslation';
import { type TimeZoneMap, getTimeZoneLabel } from '../../../../hooks/useTimeZones';
import { getCalendarDateDisplay } from '../../../../utils/dates';
import * as policyUtils from '../../../../utils/updatePolicy';
import { getOneTimeWindowTimeZone } from '../fleetSpecUtils';
import { type FleetFormValues, type OneTimeWindowForm, type UpdatePolicyForm } from '../../../../types/deviceSpec';
import { FormGroupWithHelperText } from '../../../common/WithHelperText';
import CalendarDateField from '../../../form/CalendarDateField';
import { DefaultHelperText } from '../../../form/FieldHelperText';
import FormSelectTypeahead from '../../../form/FormSelectTypeahead';
import TextField from '../../../form/TextField';
import ExpandableFormCard from './ExpandableFormCard';

const OverlapAlert = ({ config, entry }: { config: ScheduleTimeZoneConfig; entry: OneTimeWindowEntry }) => {
  const { t } = useTranslation();
  if (!config.hasRecurring || !config.canAssessOverlap) {
    return null;
  }
  const assessment = policyUtils.assessOneTimeStandingOverlap(
    entry.window.date,
    entry.window.startsAt,
    entry.window.startGraceDuration,
    config.timeZone,
    config.standing,
  );
  if (assessment.kind === 'none') {
    return null;
  }

  const standingGrace = config.standing.startGraceDuration;
  // getEndTime wraps at 24h, so it cannot represent multi-day windows.
  const standingRange =
    config.standing.startsAt && standingGrace && policyUtils.durationToMinutes(standingGrace) < 24 * 60
      ? `${config.standing.startsAt}–${policyUtils.getEndTime(config.standing.startsAt, standingGrace)}`
      : undefined;

  let bodyText = '';
  let title = '';
  switch (assessment.kind) {
    case 'likely_covered':
      bodyText = standingRange
        ? t(
            'This one-time window falls entirely inside the recurring schedule ({{ range }}) on that day. Confirm you still need a separate one-time window. Saving is not blocked.',
            { range: standingRange },
          )
        : t(
            'This one-time window falls entirely inside the recurring schedule on that day. Confirm you still need a separate one-time window. Saving is not blocked.',
          );
      title = t('May already be covered');
      break;
    case 'clock_overlap':
      bodyText = standingRange
        ? t(
            'This one-time window overlaps the recurring schedule ({{ range }}) on that day. Updates may start in either period. Saving is not blocked.',
            { range: standingRange },
          )
        : t(
            'This one-time window overlaps the recurring schedule on that day. Updates may start in either period. Saving is not blocked.',
          );
      title = t('Overlapping windows');
      break;
    case 'timezone_uncertain':
      bodyText = t(
        'This one-time window and the recurring schedule use different timezones. Overlap is only calculated when both use the same timezone (including device local). Review both schedules carefully. Saving is not blocked.',
      );
      title = t('Timezone differs - overlap not confirmed');
      break;
  }

  return (
    <Alert variant="warning" isInline title={title}>
      {bodyText}
    </Alert>
  );
};

const TimePair = ({
  startName,
  startsAt,
  startGraceDuration,
  label,
  isReadOnly,
  mirrorFieldPrefix,
}: {
  startName: string;
  startsAt: string;
  startGraceDuration: string;
  label: string;
  isReadOnly?: boolean;
  mirrorFieldPrefix?: string;
}) => {
  const { t } = useTranslation();
  const { setFieldValue } = useFormikContext<FleetFormValues>();
  const selectableTimes = React.useMemo(() => policyUtils.getSelectableTimes(), []);
  const isValidTypedItem = React.useCallback((value: string) => policyUtils.valid24HourClockRegExp.test(value), []);
  const transformTypedItem = React.useCallback((time: string) => {
    if (policyUtils.formatted24HourClockRegExp.test(time)) {
      return time;
    }
    const match = time.match(/^(\d{1,2})?:?(\d{2})?$/);
    return match ? `${policyUtils.formatTimePart(match[1])}:${match[2]}` : policyUtils.defaultStartTime;
  }, []);

  const derivedEnd = policyUtils.getEndTime(startsAt || policyUtils.defaultStartTime, startGraceDuration);

  return (
    <Flex>
      <FlexItem>
        <FormSelectTypeahead
          name={startName}
          label={label}
          placeholderText={t('Enter time (hh:mm)', { nsSeparator: '|' })}
          defaultId={policyUtils.defaultStartTime}
          items={selectableTimes}
          isValidTypedItem={isValidTypedItem}
          transformTypedItem={transformTypedItem}
          isDisabled={isReadOnly}
          onChangeCustom={
            mirrorFieldPrefix ? (value) => void setFieldValue(`${mirrorFieldPrefix}.startsAt`, value) : undefined
          }
        />
      </FlexItem>
      <FlexItem>
        <span className="fctl-one-time-windows__to">{t('to')}</span>
      </FlexItem>
      <FlexItem>{derivedEnd}</FlexItem>
    </Flex>
  );
};

type OneTimeWindowSchedule = 'download' | 'install';

type RemovableWindow = {
  schedule: OneTimeWindowSchedule;
  window: OneTimeWindowForm;
};

type OneTimeWindowEntry = RemovableWindow & {
  index: number;
  displayIndex: number;
};

type ScheduleTimeZoneConfig = {
  hasRecurring: boolean;
  canAssessOverlap: boolean;
  timeZone: string;
  standing: policyUtils.StandingScheduleFields;
};

const getScheduleTimeZoneConfig = (
  updatePolicy: UpdatePolicyForm,
  schedule: OneTimeWindowSchedule,
  window?: OneTimeWindowForm,
): ScheduleTimeZoneConfig => {
  const useInstallFields = schedule === 'install' && updatePolicy.downloadAndInstallDiffer;
  const cron = useInstallFields ? updatePolicy.installCron : updatePolicy.downloadCron;
  const hasRecurring = Boolean(cron);
  const startsAt = useInstallFields ? updatePolicy.installStartsAt : updatePolicy.downloadStartsAt;
  const startGraceDuration = useInstallFields
    ? updatePolicy.installStartGraceDuration
    : updatePolicy.downloadStartGraceDuration;
  const timeZone = getOneTimeWindowTimeZone(updatePolicy, schedule, window);
  return {
    hasRecurring,
    canAssessOverlap: !cron || policyUtils.isUiSupportedCron(cron),
    timeZone,
    standing: {
      startsAt,
      startGraceDuration,
      scheduleMode: useInstallFields ? updatePolicy.installScheduleMode : updatePolicy.downloadScheduleMode,
      weekDays: useInstallFields ? updatePolicy.installWeekDays : updatePolicy.downloadWeekDays,
      timeZone: schedule === 'install' ? updatePolicy.installTimeZone : updatePolicy.downloadTimeZone,
    },
  };
};

const getWindowFieldPrefix = (entry: Pick<OneTimeWindowEntry, 'schedule' | 'index'>) =>
  `updatePolicy.${entry.schedule === 'install' ? 'installOneTimeWindows' : 'downloadOneTimeWindows'}[${entry.index}]`;

const getScheduleWindows = (updatePolicy: UpdatePolicyForm, schedule: OneTimeWindowSchedule) =>
  (schedule === 'install' ? updatePolicy.installOneTimeWindows : updatePolicy.downloadOneTimeWindows) || [];

const OneTimeWindowTimeZone = ({
  zoneItems,
  name,
  scheduleTimeZone,
  mirrorName,
  mirrorScheduleTimeZone,
  label,
  isReadOnly,
}: {
  zoneItems: TimeZoneMap;
  name: string;
  scheduleTimeZone: string;
  mirrorName?: string;
  mirrorScheduleTimeZone?: string;
  label?: string;
  isReadOnly?: boolean;
}) => {
  const { t } = useTranslation();
  const [{ value }] = useField<string | undefined>({ name });
  const [{ value: mirrorValue }] = useField<string | undefined>({ name: mirrorName || name });
  const { setValues } = useFormikContext<FleetFormValues>();

  // A shared control stores the override on whichever side differs from its schedule default.
  const selectedValue = value ?? mirrorValue;
  const hasOverride = selectedValue !== undefined;
  const showSplitInherit =
    mirrorName !== undefined && mirrorScheduleTimeZone !== undefined && mirrorScheduleTimeZone !== scheduleTimeZone;

  const setTimeZone = (timeZone: string | undefined) => {
    const selectedTimeZone = timeZone ?? scheduleTimeZone;
    const timeZoneOverride = selectedTimeZone === scheduleTimeZone ? undefined : selectedTimeZone;
    const mirrorTimeZoneOverride = selectedTimeZone === mirrorScheduleTimeZone ? undefined : selectedTimeZone;
    void setValues((values) => {
      const withTimeZone = setIn(values, name, timeZoneOverride) as FleetFormValues;
      return mirrorName ? (setIn(withTimeZone, mirrorName, mirrorTimeZoneOverride) as FleetFormValues) : withTimeZone;
    });
  };

  const setInherit = () => {
    void setValues((values) => {
      const withTimeZone = setIn(values, name, undefined) as FleetFormValues;
      return mirrorName ? (setIn(withTimeZone, mirrorName, undefined) as FleetFormValues) : withTimeZone;
    });
  };

  const setOverrideLocal = () => {
    void setValues((values) => {
      const withTimeZone = setIn(values, name, policyUtils.localDeviceTimezone) as FleetFormValues;
      return mirrorName
        ? (setIn(withTimeZone, mirrorName, policyUtils.localDeviceTimezone) as FleetFormValues)
        : withTimeZone;
    });
  };

  return (
    <FormGroup label={label || t('Timezone')} isStack className="fctl-policy-timezone">
      {isReadOnly ? (
        <span>{getTimeZoneLabel(selectedValue ?? scheduleTimeZone, t)}</span>
      ) : (
        <>
          <Checkbox
            id={`${name}-same`}
            label={t('Use the same timezone as above')}
            isChecked={!hasOverride}
            onChange={(_, checked) => {
              if (checked) {
                setInherit();
              } else {
                setOverrideLocal();
              }
            }}
          />
          {!hasOverride ? (
            <div className="fctl-policy-timezone__inherit">
              {showSplitInherit ? (
                <>
                  <Label isCompact color="grey" icon={<OutlinedClockIcon />}>
                    {t('Download')}: {getTimeZoneLabel(scheduleTimeZone, t)}
                  </Label>
                  <Label isCompact color="grey" icon={<OutlinedClockIcon />}>
                    {t('Install')}: {getTimeZoneLabel(mirrorScheduleTimeZone, t)}
                  </Label>
                </>
              ) : (
                <Label isCompact color="grey" icon={<OutlinedClockIcon />}>
                  {getTimeZoneLabel(scheduleTimeZone, t)}
                </Label>
              )}
            </div>
          ) : (
            <div className="fctl-policy-timezone__zone-select">
              <FormSelectTypeahead
                name={value === undefined && mirrorValue !== undefined && mirrorName ? mirrorName : name}
                defaultId={policyUtils.localDeviceTimezone}
                items={zoneItems}
                label={label || t('Timezone')}
                placeholderText={t('Select a timezone')}
                onChangeCustom={(selectedTimeZone) => setTimeZone(selectedTimeZone)}
              />
            </div>
          )}
        </>
      )}
    </FormGroup>
  );
};

const OneTimeWindowCard = ({
  zoneItems,
  entries,
  isReadOnly,
  onRemove,
}: {
  zoneItems: TimeZoneMap;
  entries: OneTimeWindowEntry[];
  isReadOnly?: boolean;
  onRemove: (items: RemovableWindow[]) => void;
}) => {
  const { t } = useTranslation();
  const {
    values: { updatePolicy },
    setValues,
    setFieldValue,
  } = useFormikContext<FleetFormValues>();
  const firstEntry = entries[0];
  const [isExpanded, setIsExpanded] = React.useState(!firstEntry.window.date);
  const hasDownload = entries.some((entry) => entry.schedule === 'download');
  const hasUpdate = entries.some((entry) => entry.schedule === 'install');
  const isMixed = hasDownload && hasUpdate;
  const downloadEntry = entries.find((entry) => entry.schedule === 'download');
  const installEntry = entries.find((entry) => entry.schedule === 'install');
  const groupKey = entries.map((entry) => `${entry.schedule}|${entry.window.id}`).join('|');
  const effectiveTimeZonesDiffer = Boolean(
    downloadEntry &&
      installEntry &&
      getOneTimeWindowTimeZone(updatePolicy, 'download', downloadEntry.window) !==
        getOneTimeWindowTimeZone(updatePolicy, 'install', installEntry.window),
  );
  // Inherited timezone differences do not split a newly added window by default.
  const defaultIsSplit = Boolean(
    downloadEntry &&
      installEntry &&
      (downloadEntry.window.startsAt !== installEntry.window.startsAt ||
        downloadEntry.window.startGraceDuration !== installEntry.window.startGraceDuration ||
        (Boolean(firstEntry.window.date) && effectiveTimeZonesDiffer)),
  );
  const [splitState, setSplitState] = React.useState({ groupKey, value: defaultIsSplit });
  const isSplit = splitState.groupKey === groupKey ? splitState.value : defaultIsSplit;
  const hasSharedWindowFields = !isSplit && Boolean(downloadEntry && installEntry);
  const editableEntries = hasSharedWindowFields && downloadEntry ? [downloadEntry] : entries;
  const mirrorFieldPrefix = hasSharedWindowFields && installEntry ? getWindowFieldPrefix(installEntry) : undefined;

  const setSplit = (checked: boolean) => {
    if (!checked && downloadEntry && installEntry) {
      const downloadTimeZone = getOneTimeWindowTimeZone(updatePolicy, 'download', downloadEntry.window);
      const installTimeZone = getOneTimeWindowTimeZone(updatePolicy, 'install', installEntry.window);
      // Local cannot override a different schedule timezone, so prefer the other side's concrete timezone.
      const sharedTimeZone = downloadTimeZone === policyUtils.localDeviceTimezone ? installTimeZone : downloadTimeZone;
      const downloadTimeZoneOverride = sharedTimeZone === updatePolicy.downloadTimeZone ? undefined : sharedTimeZone;
      const installTimeZoneOverride = sharedTimeZone === updatePolicy.installTimeZone ? undefined : sharedTimeZone;
      const downloadPrefix = getWindowFieldPrefix(downloadEntry);
      const installPrefix = getWindowFieldPrefix(installEntry);
      void setValues((values) => {
        const withStart = setIn(values, `${installPrefix}.startsAt`, downloadEntry.window.startsAt) as FleetFormValues;
        const withGrace = setIn(
          withStart,
          `${installPrefix}.startGraceDuration`,
          downloadEntry.window.startGraceDuration,
        ) as FleetFormValues;
        const withDownloadTimeZone = setIn(
          withGrace,
          `${downloadPrefix}.timeZone`,
          downloadTimeZoneOverride,
        ) as FleetFormValues;
        return setIn(withDownloadTimeZone, `${installPrefix}.timeZone`, installTimeZoneOverride) as FleetFormValues;
      });
    }
    setSplitState({ groupKey, value: checked });
  };

  // One setValues keeps the paired entries in sync and validates them atomically.
  const syncGroupedDate = (date: string) =>
    void setValues((values) =>
      entries.reduce<FleetFormValues>(
        (next, entry) => setIn(next, `${getWindowFieldPrefix(entry)}.date`, date) as FleetFormValues,
        values,
      ),
    );

  const title = firstEntry.window.date
    ? `${t('One-time window')} · ${getCalendarDateDisplay(firstEntry.window.date)}`
    : `${t('One-time window')} ${firstEntry.displayIndex}`;

  const headerChip = isMixed ? t('One-time') : hasUpdate ? t('Update') : t('Download');

  const helperText = isMixed
    ? t(
        'Devices may start downloading or updating during this window. Work that has already started can finish after the window ends.',
      )
    : hasUpdate
      ? t(
          'Devices may start updating during this window. Work that has already started can finish after the window ends.',
        )
      : t(
          'Devices may start downloading during this window. Work that has already started can finish after the window ends.',
        );

  const renderTimeZone = (entry: OneTimeWindowEntry, mirrorEntry?: OneTimeWindowEntry) => (
    <OneTimeWindowTimeZone
      zoneItems={zoneItems}
      name={[getWindowFieldPrefix(entry), 'timeZone'].join('.')}
      scheduleTimeZone={getOneTimeWindowTimeZone(updatePolicy, entry.schedule)}
      mirrorName={mirrorEntry ? [getWindowFieldPrefix(mirrorEntry), 'timeZone'].join('.') : undefined}
      mirrorScheduleTimeZone={mirrorEntry ? getOneTimeWindowTimeZone(updatePolicy, mirrorEntry.schedule) : undefined}
      label={mirrorEntry ? t('Download and update timezones') : undefined}
      isReadOnly={isReadOnly}
    />
  );

  const editableContent = (
    <Stack hasGutter>
      <StackItem>
        <DefaultHelperText helperText={helperText} />
      </StackItem>
      <StackItem>
        <FormGroup label={t('Date')} isRequired>
          <CalendarDateField
            name={`${getWindowFieldPrefix(firstEntry)}.date`}
            isRequired
            isDisabled={isReadOnly}
            disablePastDates
            onDateChange={entries.length > 1 ? syncGroupedDate : undefined}
          />
        </FormGroup>
      </StackItem>

      {isMixed && (
        <StackItem>
          <Checkbox
            id={`one-time-window-${firstEntry.window.id}-schedules-same`}
            label={t('Use the same schedule for downloading and installing updates')}
            isChecked={!isSplit}
            isDisabled={isReadOnly}
            onChange={(_, checked) => setSplit(!checked)}
          />
        </StackItem>
      )}

      {editableEntries.map((entry) => {
        const fieldPrefix = getWindowFieldPrefix(entry);
        const windowLabel = isSplit
          ? entry.schedule === 'install'
            ? t('Update window')
            : t('Download window')
          : isMixed
            ? t('Download and install window')
            : entry.schedule === 'install'
              ? t('Update window')
              : t('Download window');

        return (
          <StackItem key={entry.window.id}>
            <Stack hasGutter>
              <StackItem>
                <FormGroup label={windowLabel} isRequired>
                  <TimePair
                    startName={`${fieldPrefix}.startsAt`}
                    startsAt={entry.window.startsAt}
                    startGraceDuration={entry.window.startGraceDuration}
                    label={windowLabel}
                    isReadOnly={isReadOnly}
                    mirrorFieldPrefix={mirrorFieldPrefix}
                  />
                </FormGroup>
              </StackItem>
              <StackItem>
                <FormGroupWithHelperText
                  label={t('Start grace duration')}
                  content={t(
                    'How long after the start time devices may still begin. End time above updates from start + grace.',
                  )}
                  isRequired
                >
                  <TextField
                    name={`${fieldPrefix}.startGraceDuration`}
                    aria-label={t('Start grace duration')}
                    isRequired
                    isDisabled={isReadOnly}
                    placeholder={t('e.g. 30m, 2h')}
                    onChangeCustom={
                      mirrorFieldPrefix
                        ? (value) => void setFieldValue(`${mirrorFieldPrefix}.startGraceDuration`, value)
                        : undefined
                    }
                  />
                </FormGroupWithHelperText>
              </StackItem>
              <OverlapAlert
                config={getScheduleTimeZoneConfig(updatePolicy, entry.schedule, entry.window)}
                entry={entry}
              />
              {isSplit && <StackItem>{renderTimeZone(entry)}</StackItem>}
            </Stack>
          </StackItem>
        );
      })}
      {!isSplit &&
        (hasSharedWindowFields && downloadEntry ? [downloadEntry] : entries).map((entry) => (
          <StackItem key={'timezone-' + entry.window.id}>
            {renderTimeZone(entry, hasSharedWindowFields && entry.schedule === 'download' ? installEntry : undefined)}
          </StackItem>
        ))}
    </Stack>
  );

  return (
    <FormSection>
      <Split hasGutter>
        <SplitItem isFilled>
          <ExpandableFormCard
            title={title}
            isExpanded={isExpanded}
            onToggle={() => setIsExpanded((value) => !value)}
            expandLabel={t('Expand one-time window')}
            collapseLabel={t('Collapse one-time window')}
            headerActions={
              <Label isCompact variant="filled" color="blue">
                {headerChip}
              </Label>
            }
          >
            {editableContent}
          </ExpandableFormCard>
        </SplitItem>
        {!isReadOnly && (
          <SplitItem>
            <Button
              aria-label={t('Remove one-time window')}
              variant="link"
              isDanger
              icon={<MinusCircleIcon />}
              iconPosition="start"
              onClick={() => onRemove(entries)}
            />
          </SplitItem>
        )}
      </Split>
    </FormSection>
  );
};

const OneTimeWindowsSection = ({ zoneItems, isReadOnly }: { zoneItems: TimeZoneMap; isReadOnly?: boolean }) => {
  const { t } = useTranslation();
  const {
    values: { updatePolicy },
    setFieldValue,
  } = useFormikContext<FleetFormValues>();

  const schedules: OneTimeWindowSchedule[] = ['download', 'install'];
  const entries: OneTimeWindowEntry[] = [];
  let displayCounter = 0;
  schedules.forEach((schedule) => {
    getScheduleWindows(updatePolicy, schedule).forEach((window, index) => {
      if (
        !policyUtils.isOneTimeWindowExpired(
          window.date,
          window.startsAt,
          window.startGraceDuration,
          getOneTimeWindowTimeZone(updatePolicy, schedule, window),
        )
      ) {
        displayCounter += 1;
        entries.push({ schedule, window, index, displayIndex: displayCounter });
      }
    });
  });

  const windowGroups = policyUtils.groupOneTimeWindowEntries(entries);

  const removeWindows = (items: RemovableWindow[]) => {
    let downloadOneTimeWindows = updatePolicy.downloadOneTimeWindows || [];
    let installOneTimeWindows = updatePolicy.installOneTimeWindows || [];
    schedules.forEach((schedule) => {
      const removedIds = new Set(items.filter((item) => item.schedule === schedule).map((item) => item.window.id));
      if (!removedIds.size) {
        return;
      }
      if (schedule === 'install') {
        installOneTimeWindows = installOneTimeWindows.filter((window) => !removedIds.has(window.id));
      } else {
        downloadOneTimeWindows = downloadOneTimeWindows.filter((window) => !removedIds.has(window.id));
      }
    });
    // One update so the updatePolicy object-level Yup test re-runs immediately.
    void setFieldValue('updatePolicy', {
      ...updatePolicy,
      downloadOneTimeWindows,
      installOneTimeWindows,
    });
  };

  const timezoneLabel = (window: OneTimeWindowForm, schedule: OneTimeWindowSchedule) => {
    const timeZone = getOneTimeWindowTimeZone(updatePolicy, schedule, window);
    const label = timeZone === policyUtils.localDeviceTimezone ? t('Device local') : timeZone;
    return window.timeZone ? label : t('{{ tz }} (from schedule)', { tz: label });
  };

  return (
    <>
      {windowGroups.map((group) => (
        <OneTimeWindowCard
          key={group[0].window.id}
          zoneItems={zoneItems}
          entries={group}
          isReadOnly={isReadOnly}
          onRemove={removeWindows}
        />
      ))}

      {schedules.map((schedule) => {
        const expiredWindows = getScheduleWindows(updatePolicy, schedule).filter((window) =>
          policyUtils.isOneTimeWindowExpired(
            window.date,
            window.startsAt,
            window.startGraceDuration,
            getOneTimeWindowTimeZone(updatePolicy, schedule, window),
          ),
        );
        if (!expiredWindows.length) {
          return null;
        }
        return (
          <details key={schedule} className="fctl-one-time-windows__past" open>
            <summary>
              {schedule === 'install'
                ? t('Past update windows ({{ total }})', { total: expiredWindows.length })
                : t('Past download windows ({{ total }})', { total: expiredWindows.length })}
            </summary>
            <ul className="fctl-one-time-windows__past-list">
              {expiredWindows.map((window) => {
                const grace = policyUtils.isPositiveDuration(window.startGraceDuration)
                  ? window.startGraceDuration
                  : undefined;
                return (
                  <li key={window.id} className="fctl-one-time-windows__expired">
                    <span>
                      {getCalendarDateDisplay(window.date)} ·{' '}
                      {grace
                        ? t('{{ start }}, grace: {{ grace }}', { start: window.startsAt, grace })
                        : window.startsAt}{' '}
                      · {timezoneLabel(window, schedule)}
                    </span>
                    <span className="fctl-one-time-windows__expired-actions">
                      <span className="fctl-one-time-windows__expired-label">{t('Expired')}</span>
                      {!isReadOnly && (
                        <Button
                          variant="link"
                          isDanger
                          isInline
                          aria-label={t('Remove expired one-time window')}
                          onClick={() => removeWindows([{ schedule, window }])}
                        >
                          {t('Remove')}
                        </Button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </>
  );
};

export default OneTimeWindowsSection;
