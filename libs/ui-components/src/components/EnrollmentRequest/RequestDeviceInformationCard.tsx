import * as React from 'react';
import {
  CardBody,
  CardTitle,
  Content,
  DescriptionList,
  ExpandableSection,
  Stack,
  StackItem,
} from '@patternfly/react-core';

import { type SystemInfoEntry } from '../../hooks/useDeviceSystemInfo';
import { useTranslation } from '../../hooks/useTranslation';
import DetailsPageCard from '../DetailsPage/DetailsPageCard';
import SystemInfoDescriptionGroup from '../Device/DeviceDetails/SystemInfoDescriptionGroup';

/** Number of system information fields shown before "Show full system info". */
const VISIBLE_ENTRIES_COUNT = 6;

type RequestDeviceInformationCardProps = {
  systemEntries: SystemInfoEntry[];
  customEntries: SystemInfoEntry[];
};

type ListedEntry = {
  /** System and custom keys can match, so the list key includes the source. The entry key is kept as reported. */
  listKey: string;
  entry: SystemInfoEntry;
};

const toListedEntries = (source: 'system' | 'custom', entries: SystemInfoEntry[]): ListedEntry[] =>
  entries.map((entry) => ({ listKey: `${source}__${entry.key}`, entry }));

const EntriesList = ({ entries }: { entries: ListedEntry[] }) => (
  <DescriptionList columnModifier={{ default: '1Col', md: '2Col' }}>
    {entries.map(({ listKey, entry }) => (
      <SystemInfoDescriptionGroup key={listKey} entry={entry} />
    ))}
  </DescriptionList>
);

/**
 * System information reported in the onboarding request. The first fields are always shown, and the rest,
 * including the custom information, is in a collapsible section.
 */
const RequestDeviceInformationCard = ({ systemEntries, customEntries }: RequestDeviceInformationCardProps) => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = React.useState(false);
  const visibleEntries = toListedEntries('system', systemEntries.slice(0, VISIBLE_ENTRIES_COUNT));
  const additionalEntries = [
    ...toListedEntries('system', systemEntries.slice(VISIBLE_ENTRIES_COUNT)),
    ...toListedEntries('custom', customEntries),
  ];

  return (
    <DetailsPageCard>
      <CardTitle>{t('Device information')}</CardTitle>
      <CardBody>
        {systemEntries.length > 0 || customEntries.length > 0 ? (
          <Stack hasGutter>
            <StackItem>
              <Content component="p">{t('Reported when this request was submitted.')}</Content>
            </StackItem>
            {visibleEntries.length > 0 && (
              <StackItem>
                <EntriesList entries={visibleEntries} />
              </StackItem>
            )}
            {additionalEntries.length > 0 && (
              <StackItem>
                <ExpandableSection
                  toggleText={isExpanded ? t('Hide full system info') : t('Show full system info')}
                  onToggle={(_event, expanded) => setIsExpanded(expanded)}
                  isExpanded={isExpanded}
                >
                  <EntriesList entries={additionalEntries} />
                </ExpandableSection>
              </StackItem>
            )}
          </Stack>
        ) : (
          <Content component="p">{t("The device didn't report system information.")}</Content>
        )}
      </CardBody>
    </DetailsPageCard>
  );
};

export default RequestDeviceInformationCard;
