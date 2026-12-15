import * as React from 'react';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Divider,
  Flex,
  FlexItem,
  Label,
  Stack,
  StackItem,
  Switch,
  Title,
} from '@patternfly/react-core';
import { AngleDownIcon } from '@patternfly/react-icons/dist/js/icons/angle-down-icon';
import { AngleRightIcon } from '@patternfly/react-icons/dist/js/icons/angle-right-icon';
import type { TFunction } from 'i18next';

import { type Fleet } from '@flightctl/types';
import { useTranslation } from '../../../hooks/useTranslation';
import { getTimeZoneLabel } from '../../../hooks/useTimeZones';
import { type OneTimeWindowForm, type UpdatePolicyForm } from '../../../types/deviceSpec';
import { getCalendarDateDisplay } from '../../../utils/dates';
import LabelWithHelperText from '../../common/WithHelperText';
import { getOneTimeWindowTimeZone, getUpdatePolicyValues } from '../CreateFleet/fleetSpecUtils';
import * as policyUtils from '../../../utils/updatePolicy';

import './FleetUpdatePolicyContent.css';

const weekdayShortLabels = (weekDays: boolean[] | undefined, t: TFunction) => {
  const labels = [t('Sun'), t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat')];
  return (weekDays || [])
    .map((selected, index) => (selected ? labels[index] : null))
    .filter(Boolean)
    .join(', ');
};

const oneTimeTimezoneDisplay = (
  window: OneTimeWindowForm,
  schedule: 'download' | 'install',
  updatePolicy: UpdatePolicyForm,
  t: TFunction,
) => {
  const timeZone = getOneTimeWindowTimeZone(updatePolicy, schedule, window);
  const label = getTimeZoneLabel(timeZone, t);
  return window.timeZone ? label : t('{{ tz }} (from schedule)', { tz: label });
};

type CollapsibleWindowPanelProps = {
  title: React.ReactNode;
  headerActions?: React.ReactNode;
  expandLabel: string;
  collapseLabel: string;
  className?: string;
};

const CollapsibleWindowPanel = ({
  title,
  headerActions,
  expandLabel,
  collapseLabel,
  className,
  children,
}: React.PropsWithChildren<CollapsibleWindowPanelProps>) => {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const panelClass = [
    'fctl-fleet-update-policy__panel',
    isExpanded ? 'fctl-fleet-update-policy__panel--expanded' : 'fctl-fleet-update-policy__panel--collapsed',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={panelClass}>
      <Flex
        alignItems={{ default: 'alignItemsCenter' }}
        justifyContent={{ default: 'justifyContentSpaceBetween' }}
        gap={{ default: 'gapXs' }}
        flexWrap={{ default: 'nowrap' }}
        className="fctl-fleet-update-policy__panel-header"
      >
        <FlexItem>
          <Button
            variant="plain"
            size="sm"
            className="fctl-fleet-update-policy__toggle"
            onClick={() => setIsExpanded((value) => !value)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? collapseLabel : expandLabel}
          >
            {isExpanded ? <AngleDownIcon /> : <AngleRightIcon />}
          </Button>
        </FlexItem>
        <FlexItem grow={{ default: 'grow' }} className="fctl-fleet-update-policy__panel-title">
          {title}
        </FlexItem>
        {headerActions ? <FlexItem shrink={{ default: 'shrink' }}>{headerActions}</FlexItem> : null}
      </Flex>
      {isExpanded ? <div className="fctl-fleet-update-policy__panel-body">{children}</div> : null}
    </div>
  );
};

const PanelTitle = ({ children }: React.PropsWithChildren) => (
  <Title headingLevel="h4" size="md" className="fctl-fleet-update-policy__section-title">
    {children}
  </Title>
);

const ScheduleFields = ({
  days,
  startsAt,
  grace,
  timeZone,
}: {
  days?: string;
  startsAt: string;
  grace?: string;
  timeZone: string;
}) => {
  const { t } = useTranslation();
  return (
    <DescriptionList isHorizontal isCompact termWidth="12ch" className="fctl-fleet-update-policy__fields">
      {days ? (
        <DescriptionListGroup>
          <DescriptionListTerm>{t('Days')}</DescriptionListTerm>
          <DescriptionListDescription>{days}</DescriptionListDescription>
        </DescriptionListGroup>
      ) : null}
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Time')}</DescriptionListTerm>
        <DescriptionListDescription>
          {policyUtils.isPositiveDuration(grace)
            ? t('{{ start }}, start grace: {{ grace }}', { start: startsAt, grace })
            : startsAt}
        </DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Timezone')}</DescriptionListTerm>
        <DescriptionListDescription>{timeZone}</DescriptionListDescription>
      </DescriptionListGroup>
    </DescriptionList>
  );
};

const FrequencyLabel = ({ isWeekly }: { isWeekly: boolean }) => {
  const { t } = useTranslation();
  return (
    <Label isCompact color="blue">
      {isWeekly ? t('Weekly') : t('Daily')}
    </Label>
  );
};

const CronFields = ({ cron, grace, timeZone }: { cron: string; grace?: string; timeZone: string }) => {
  const { t } = useTranslation();
  return (
    <DescriptionList isHorizontal isCompact termWidth="12ch" className="fctl-fleet-update-policy__fields">
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Cron')}</DescriptionListTerm>
        <DescriptionListDescription>
          <code>{cron}</code>
          {policyUtils.isPositiveDuration(grace) && <>{`, ${t('start grace')}: ${grace}`}</>}
        </DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Timezone')}</DescriptionListTerm>
        <DescriptionListDescription>{timeZone}</DescriptionListDescription>
      </DescriptionListGroup>
    </DescriptionList>
  );
};

type RecurringSide = {
  key: 'download' | 'install';
  cron: string;
  startGraceDuration?: string;
  timeZone: string;
  scheduleMode: UpdatePolicyForm['downloadScheduleMode'];
  weekDays: boolean[];
};

const getRecurringSides = (updatePolicy: UpdatePolicyForm): RecurringSide[] => {
  const sides: RecurringSide[] = [];
  if (updatePolicy.downloadCron) {
    sides.push({
      key: 'download',
      cron: updatePolicy.downloadCron,
      startGraceDuration: updatePolicy.downloadStartGraceDuration,
      timeZone: updatePolicy.downloadTimeZone,
      scheduleMode: updatePolicy.downloadScheduleMode,
      weekDays: updatePolicy.downloadWeekDays,
    });
  }
  if (updatePolicy.installCron) {
    sides.push({
      key: 'install',
      cron: updatePolicy.installCron,
      startGraceDuration: updatePolicy.installStartGraceDuration,
      timeZone: updatePolicy.installTimeZone,
      scheduleMode: updatePolicy.installScheduleMode,
      weekDays: updatePolicy.installWeekDays,
    });
  }
  return sides;
};

const SideChip = ({ side }: { side: RecurringSide }) => {
  const { t } = useTranslation();
  return policyUtils.isUiSupportedCron(side.cron) ? (
    <FrequencyLabel isWeekly={side.scheduleMode === policyUtils.UpdateScheduleMode.Weekly} />
  ) : (
    <Label isCompact color="purple">
      {t('Custom')}
    </Label>
  );
};

const SideFields = ({ side, updatePolicy }: { side: RecurringSide; updatePolicy: UpdatePolicyForm }) => {
  const { t } = useTranslation();
  if (!policyUtils.isUiSupportedCron(side.cron)) {
    return (
      <CronFields cron={side.cron} grace={side.startGraceDuration} timeZone={getTimeZoneLabel(side.timeZone, t)} />
    );
  }
  return (
    <ScheduleFields
      days={
        side.scheduleMode === policyUtils.UpdateScheduleMode.Weekly
          ? weekdayShortLabels(side.weekDays, t) || '-'
          : undefined
      }
      startsAt={
        updatePolicy[side.key === 'install' ? 'installStartsAt' : 'downloadStartsAt'] || policyUtils.defaultStartTime
      }
      grace={side.startGraceDuration}
      timeZone={getTimeZoneLabel(side.timeZone, t)}
    />
  );
};

const recurringSidesMatch = (a: RecurringSide, b: RecurringSide) =>
  a.cron === b.cron &&
  a.startGraceDuration === b.startGraceDuration &&
  a.timeZone === b.timeZone &&
  a.scheduleMode === b.scheduleMode &&
  a.weekDays.join() === b.weekDays.join();

const RecurringSection = ({ updatePolicy }: { updatePolicy: UpdatePolicyForm }) => {
  const { t } = useTranslation();
  const sides = getRecurringSides(updatePolicy);
  if (!sides.length) {
    return null;
  }
  const isSplit = sides.length > 1 && !recurringSidesMatch(sides[0], sides[1]);

  return (
    <CollapsibleWindowPanel
      title={<PanelTitle>{t('Recurring')}</PanelTitle>}
      headerActions={isSplit ? undefined : <SideChip side={sides[0]} />}
      expandLabel={t('Expand recurring window')}
      collapseLabel={t('Collapse recurring window')}
    >
      <Stack hasGutter>
        {isSplit ? (
          sides.map((side, index) => (
            <React.Fragment key={side.key}>
              {index > 0 && (
                <StackItem>
                  <Divider />
                </StackItem>
              )}
              <StackItem>
                <Flex alignItems={{ default: 'alignItemsCenter' }} gap={{ default: 'gapSm' }}>
                  <FlexItem>
                    <PanelTitle>{side.key === 'install' ? t('Update') : t('Download')}</PanelTitle>
                  </FlexItem>
                  <FlexItem>
                    <SideChip side={side} />
                  </FlexItem>
                </Flex>
              </StackItem>
              <StackItem>
                <SideFields side={side} updatePolicy={updatePolicy} />
              </StackItem>
            </React.Fragment>
          ))
        ) : (
          <>
            {sides.length === 1 && (
              <StackItem>
                <PanelTitle>{sides[0].key === 'install' ? t('Update') : t('Download')}</PanelTitle>
              </StackItem>
            )}
            <StackItem>
              <SideFields side={sides[0]} updatePolicy={updatePolicy} />
            </StackItem>
          </>
        )}
      </Stack>
    </CollapsibleWindowPanel>
  );
};

type WindowEntry = { schedule: 'download' | 'install'; window: OneTimeWindowForm };

const OneTimeSideFields = ({ window, timeZone }: { window: OneTimeWindowForm; timeZone: string }) => {
  const { t } = useTranslation();

  const hasGrace = policyUtils.isPositiveDuration(window.startGraceDuration);
  return (
    <DescriptionList isHorizontal isCompact termWidth="12ch" className="fctl-fleet-update-policy__fields">
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Time')}</DescriptionListTerm>
        <DescriptionListDescription>
          {hasGrace
            ? t('{{ start }}, grace: {{ grace }}', { start: window.startsAt, grace: window.startGraceDuration })
            : window.startsAt}
        </DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Timezone')}</DescriptionListTerm>
        <DescriptionListDescription>{timeZone}</DescriptionListDescription>
      </DescriptionListGroup>
    </DescriptionList>
  );
};

const OneTimeWindowFields = ({ entries, updatePolicy }: { entries: WindowEntry[]; updatePolicy: UpdatePolicyForm }) => {
  const { t } = useTranslation();
  const download = entries.find((entry) => entry.schedule === 'download');
  const install = entries.find((entry) => entry.schedule === 'install');
  const primary = download || install;
  if (!primary) {
    return null;
  }
  const timeZoneFor = (entry: WindowEntry) => getOneTimeWindowTimeZone(updatePolicy, entry.schedule, entry.window);
  const differs = Boolean(
    download &&
      install &&
      (download.window.startsAt !== install.window.startsAt ||
        download.window.startGraceDuration !== install.window.startGraceDuration ||
        timeZoneFor(download) !== timeZoneFor(install) ||
        Boolean(download.window.timeZone) !== Boolean(install.window.timeZone)),
  );

  const displayTimeZoneFor = (entry: WindowEntry) =>
    oneTimeTimezoneDisplay(entry.window, entry.schedule, updatePolicy, t);

  const chip = download && install ? t('One-time') : install ? t('Update') : t('Download');

  return (
    <CollapsibleWindowPanel
      title={<PanelTitle>{getCalendarDateDisplay(primary.window.date)}</PanelTitle>}
      headerActions={
        <Label isCompact color="blue">
          {chip}
        </Label>
      }
      expandLabel={t('Expand one-time window')}
      collapseLabel={t('Collapse one-time window')}
    >
      <Stack hasGutter>
        <StackItem>
          <DescriptionList isHorizontal isCompact termWidth="8ch" className="fctl-fleet-update-policy__fields">
            <DescriptionListGroup>
              <DescriptionListTerm>{t('Date')}</DescriptionListTerm>
              <DescriptionListDescription>{getCalendarDateDisplay(primary.window.date)}</DescriptionListDescription>
            </DescriptionListGroup>
          </DescriptionList>
        </StackItem>
        {download && install && differs ? (
          <>
            <StackItem>
              <PanelTitle>{t('Download')}</PanelTitle>
            </StackItem>
            <StackItem>
              <OneTimeSideFields window={download.window} timeZone={displayTimeZoneFor(download)} />
            </StackItem>
            <StackItem>
              <Divider />
            </StackItem>
            <StackItem>
              <PanelTitle>{t('Update')}</PanelTitle>
            </StackItem>
            <StackItem>
              <OneTimeSideFields window={install.window} timeZone={displayTimeZoneFor(install)} />
            </StackItem>
          </>
        ) : (
          <StackItem>
            <OneTimeSideFields window={primary.window} timeZone={displayTimeZoneFor(primary)} />
          </StackItem>
        )}
      </Stack>
    </CollapsibleWindowPanel>
  );
};

/**
 * Fleet-detail card for the update policy: recurring schedule and one-time windows,
 * straight from `downloadSchedule` / `updateSchedule`.
 */
const FleetUpdatePolicyContent = ({ fleet }: { fleet: Fleet }) => {
  const { t } = useTranslation();
  const [showExpired, setShowExpired] = React.useState(false);

  const updatePolicy = getUpdatePolicyValues(fleet.spec.template?.spec?.updatePolicy);

  const entries: WindowEntry[] = [
    ...updatePolicy.downloadOneTimeWindows.map((window) => ({ schedule: 'download' as const, window })),
    ...updatePolicy.installOneTimeWindows.map((window) => ({ schedule: 'install' as const, window })),
  ];
  const activeEntries = entries.filter(
    (entry) =>
      !policyUtils.isOneTimeWindowExpired(
        entry.window.date,
        entry.window.startsAt,
        entry.window.startGraceDuration,
        getOneTimeWindowTimeZone(updatePolicy, entry.schedule, entry.window),
      ),
  );
  const expiredEntries = entries.filter((entry) =>
    policyUtils.isOneTimeWindowExpired(
      entry.window.date,
      entry.window.startsAt,
      entry.window.startGraceDuration,
      getOneTimeWindowTimeZone(updatePolicy, entry.schedule, entry.window),
    ),
  );

  const windowGroups = policyUtils.groupOneTimeWindowEntries(activeEntries);
  const hasRecurring = policyUtils.hasRecurringSchedule(updatePolicy);
  const hasActive = hasRecurring || activeEntries.length > 0;
  const showExpiredSection = showExpired && expiredEntries.length > 0;
  const hasVisibleContent = hasActive || showExpiredSection;

  const expiredTitle =
    expiredEntries.length === 1
      ? getCalendarDateDisplay(expiredEntries[0].window.date)
      : t('{{count}} past windows', { count: expiredEntries.length });

  return (
    <Card className="fctl-fleet-update-policy">
      <CardHeader
        actions={
          expiredEntries.length > 0
            ? {
                actions: (
                  <Switch
                    id="fleet-update-policy-show-expired"
                    label={t('Show expired')}
                    isChecked={showExpired}
                    onChange={(_, checked) => setShowExpired(checked)}
                  />
                ),
              }
            : undefined
        }
      >
        <CardTitle>
          <LabelWithHelperText
            label={t('Maintenance windows')}
            content={t(
              'Windows control when devices may start downloading and installing updates. Work already in progress can finish after a window ends.',
            )}
          />
        </CardTitle>
      </CardHeader>
      <CardBody>
        <Stack hasGutter>
          {!hasVisibleContent ? (
            <StackItem>
              <Content component="p">
                {expiredEntries.length > 0 ? t('No active windows') : t('None configured')}
              </Content>
            </StackItem>
          ) : (
            <>
              {hasRecurring && (
                <StackItem>
                  <RecurringSection updatePolicy={updatePolicy} />
                </StackItem>
              )}

              {windowGroups.map((group) => (
                <StackItem key={group[0].window.id}>
                  <OneTimeWindowFields entries={group} updatePolicy={updatePolicy} />
                </StackItem>
              ))}

              {showExpiredSection && (
                <StackItem>
                  <CollapsibleWindowPanel
                    className="fctl-fleet-update-policy__panel--expired"
                    title={<PanelTitle>{expiredTitle}</PanelTitle>}
                    headerActions={<Label isCompact>{t('Expired')}</Label>}
                    expandLabel={t('Expand expired windows')}
                    collapseLabel={t('Collapse expired windows')}
                  >
                    <ul className="fctl-fleet-update-policy__expired-list">
                      {expiredEntries.map((entry) => {
                        const { startsAt, startGraceDuration } = entry.window;
                        const hasGrace = policyUtils.isPositiveDuration(startGraceDuration);
                        return (
                          <li key={entry.window.id}>
                            {getCalendarDateDisplay(entry.window.date)} ·{' '}
                            {hasGrace
                              ? t('{{ start }}, grace: {{ grace }}', { start: startsAt, grace: startGraceDuration })
                              : startsAt}{' '}
                            ·{oneTimeTimezoneDisplay(entry.window, entry.schedule, updatePolicy, t)}
                          </li>
                        );
                      })}
                    </ul>
                  </CollapsibleWindowPanel>
                </StackItem>
              )}
            </>
          )}
        </Stack>
      </CardBody>
    </Card>
  );
};

export default FleetUpdatePolicyContent;
