import React from 'react';
import {
  Content,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import type { TFunction } from 'i18next';

import type {
  DeltaGenerationForm,
  DisruptionBudgetForm,
  OneTimeWindowForm,
  RolloutPolicyForm,
  UpdatePolicyForm,
} from '../../../../types/deviceSpec';

import { useTranslation } from '../../../../hooks/useTranslation';
import { getCalendarDateDisplay } from '../../../../utils/dates';
import LabelsView from '../../../common/LabelsView';
import { getDownloadPolicyText, getInstallPolicyText } from '../../../Fleet/CreateFleet/fleetSpecUtils';
import {
  groupOneTimeWindowEntries,
  hasRecurringSchedule,
  isPositiveDuration,
  localDeviceTimezone,
} from '../../../../utils/updatePolicy';
import { getTimeZoneLabel } from '../../../../hooks/useTimeZones';

export const ReviewRolloutPolicy = ({ rolloutPolicy }: { rolloutPolicy: RolloutPolicyForm }) => {
  const { t } = useTranslation();

  return rolloutPolicy.isCustomized
    ? t('{{ count }} batches have been defined', { count: rolloutPolicy.batches.length })
    : '-';
};

export const ReviewDisruptionBudget = ({ disruptionBudget }: { disruptionBudget: DisruptionBudgetForm }) => {
  const { t } = useTranslation();
  if (!disruptionBudget.isCustomized) {
    return '-';
  }

  const groupBy = disruptionBudget.groupBy || [];
  const labels =
    groupBy.length === 0
      ? null
      : groupBy.reduce((acc, labelKey) => {
          acc[labelKey] = '';
          return acc;
        }, {});

  return (
    <Stack hasGutter>
      {labels ? (
        <StackItem>
          <LabelsView labels={labels} prefix="disruption" />
        </StackItem>
      ) : (
        t('Applies to all the fleet devices')
      )}

      {disruptionBudget.minAvailable && (
        <StackItem>
          {t('Minimum available devices: {{ minAvailable }}', { minAvailable: disruptionBudget.minAvailable })}
        </StackItem>
      )}
      {disruptionBudget.maxUnavailable && (
        <StackItem>
          {t('Maximum unavailable devices: {{ maxUnavailable }}', {
            maxUnavailable: disruptionBudget.maxUnavailable,
          })}
        </StackItem>
      )}
    </Stack>
  );
};

type ReviewOneTimeEntry = {
  schedule: 'download' | 'install';
  window: OneTimeWindowForm;
};

const formatOneTimeWindowText = (window: OneTimeWindowForm, t: TFunction) => {
  const date = getCalendarDateDisplay(window.date);
  const start = window.startsAt;
  const showGrace = isPositiveDuration(window.startGraceDuration);
  // Only append a timezone when the window overrides the schedule; inherited TZs are omitted.
  if (window.timeZone) {
    const timeZone = window.timeZone === localDeviceTimezone ? t('Device local') : window.timeZone;
    return showGrace
      ? t('{{ date }} from {{ start }} ({{ timeZone }}), grace {{ grace }}', {
          date,
          start,
          timeZone,
          grace: window.startGraceDuration,
        })
      : t('{{ date }} from {{ start }} ({{ timeZone }})', { date, start, timeZone });
  }
  return showGrace
    ? t('{{ date }} from {{ start }}, grace {{ grace }}', {
        date,
        start,
        grace: window.startGraceDuration,
      })
    : t('{{ date }} from {{ start }}', { date, start });
};

/** Paired download+install windows share one review line when schedule fields match and neither overrides TZ. */
const canGroupPairedOneTimeWindows = (download: OneTimeWindowForm, install: OneTimeWindowForm) =>
  download.startsAt === install.startsAt &&
  download.startGraceDuration === install.startGraceDuration &&
  !download.timeZone &&
  !install.timeZone;

export const ReviewUpdatePolicy = ({ updatePolicy }: { updatePolicy: UpdatePolicyForm }) => {
  const { t } = useTranslation();
  const downloadWindows = updatePolicy.downloadOneTimeWindows || [];
  const installWindows = updatePolicy.installOneTimeWindows || [];
  const hasSeparateUpdateSchedule =
    updatePolicy.downloadAndInstallDiffer || updatePolicy.installTimeZone !== updatePolicy.downloadTimeZone;

  const timezoneLine = updatePolicy.timeZonesDiffer
    ? `${t('Global timezone')}: ${t('Download')}: ${getTimeZoneLabel(updatePolicy.downloadTimeZone, t)}, ${t('Install')}: ${getTimeZoneLabel(updatePolicy.installTimeZone, t)}`
    : `${t('Global timezone')}: ${getTimeZoneLabel(updatePolicy.downloadTimeZone, t)}`;

  const oneTimeEntries: ReviewOneTimeEntry[] = [
    ...downloadWindows.map((window) => ({ schedule: 'download' as const, window })),
    ...installWindows.map((window) => ({ schedule: 'install' as const, window })),
  ];
  const oneTimeGroups = groupOneTimeWindowEntries(oneTimeEntries);
  const oneTimeDescriptions = oneTimeGroups.flatMap((group) => {
    const download = group.find((entry) => entry.schedule === 'download');
    const install = group.find((entry) => entry.schedule === 'install');
    if (download && install && canGroupPairedOneTimeWindows(download.window, install.window)) {
      return [formatOneTimeWindowText(download.window, t)];
    }
    return group.map((entry) => {
      const text = formatOneTimeWindowText(entry.window, t);
      // Unpaired windows must say which schedule they allow.
      const side = entry.schedule === 'install' ? t('Update') : t('Download');
      return `${side}: ${text}`;
    });
  });

  return (
    <Stack hasGutter>
      {updatePolicy.isCustomized && <StackItem>{timezoneLine}</StackItem>}
      {updatePolicy.downloadCron ? (
        <StackItem>
          {t('Download window')}: {getDownloadPolicyText(updatePolicy, t)}
        </StackItem>
      ) : null}
      {hasSeparateUpdateSchedule && updatePolicy.installCron ? (
        <StackItem>
          {t('Update window')}: {getInstallPolicyText(updatePolicy, t)}
        </StackItem>
      ) : null}
      {!hasRecurringSchedule(updatePolicy) && (
        <StackItem>
          {t('Recurring schedule')}: {t('None')}
        </StackItem>
      )}
      {oneTimeDescriptions.length > 0 && (
        <StackItem>
          {t('One-time windows')}: {oneTimeDescriptions.join('; ')}
        </StackItem>
      )}
    </Stack>
  );
};

export const ReviewDeltaGeneration = ({ deltaGeneration }: { deltaGeneration: DeltaGenerationForm }) => {
  const { t } = useTranslation();

  let content: React.ReactNode = null;
  if (!deltaGeneration.generateDelta) {
    content = <Content>{t('Disabled for this fleet')}</Content>;
  } else if (!deltaGeneration.isCustomized) {
    content = <Content>{t("Enabled (admin's settings)")}</Content>;
  } else {
    content = (
      <Stack>
        <StackItem>{t('Enabled (custom timeouts)')}</StackItem>
        {deltaGeneration.maxWaitForDelta && (
          <StackItem>
            {t('Rollout hold deadline')}: {deltaGeneration.maxWaitForDelta}
          </StackItem>
        )}
        {deltaGeneration.deltaGenerationTimeout && (
          <StackItem>
            {t('Per-job timeout')}: {deltaGeneration.deltaGenerationTimeout}
          </StackItem>
        )}
      </Stack>
    );
  }

  return (
    <DescriptionListGroup>
      <DescriptionListTerm>{t('Delta generation for this fleet')}</DescriptionListTerm>
      <DescriptionListDescription>{content}</DescriptionListDescription>
    </DescriptionListGroup>
  );
};
