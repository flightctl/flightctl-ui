import * as React from 'react';
import type { TFunction } from 'i18next';
import {
  Card,
  CardBody,
  CardTitle,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Icon,
  Label,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import { LockIcon } from '@patternfly/react-icons/dist/js/icons/lock-icon';
import { LockOpenIcon } from '@patternfly/react-icons/dist/js/icons/lock-open-icon';
import { BanIcon } from '@patternfly/react-icons/dist/js/icons/ban-icon';

import type { OciRepoSpec, Repository } from '@flightctl/types';
import { getLastTransitionTimeText } from '../../../utils/status/repository';
import { useTranslation } from '../../../hooks/useTranslation';
import RepositoryStatus from '../../Status/RepositoryStatus';
import { StatusDisplayContent } from '../../Status/StatusDisplay';
import LabelWithHelperText from '../../common/WithHelperText';
import DeviceDeliveryHelpContent from '../DeviceDeliveryHelpContent';
import RepositorySeedAlert from '../RepositorySeedAlert';
import RepositorySeedBadge from '../RepositorySeedBadge';
import { isInstallationSeeded } from '../utils';
import {
  getOciAccessModeLabel,
  getOciPlacementModeFromSpec,
  getRepoTypeLabel,
  getRepoUrlOrRegistry,
  hasCredentialsSettings,
  isHttpRepoSpec,
  isOciRepoSpec,
} from '../CreateRepository/utils';
import { OciPlacementMode } from '../CreateRepository/types';
import { GitRepositoryLink, HttpRepositoryUrl } from './RepositorySource';

const RepoPrivacy = ({ repo }: { repo: Repository }) => {
  const { t } = useTranslation();

  const isPrivate = hasCredentialsSettings(repo.spec);

  return isPrivate ? (
    <>
      <Icon>
        <LockIcon />
      </Icon>{' '}
      {t('Private repository')}
    </>
  ) : (
    <>
      <Icon>
        <LockOpenIcon />
      </Icon>{' '}
      {t('Public repository')}
    </>
  );
};

const RegistryOrUrl = ({ repo }: { repo: Repository }) => {
  const urlOrRegistry = getRepoUrlOrRegistry(repo.spec);
  if (isOciRepoSpec(repo.spec)) {
    return urlOrRegistry;
  }
  if (isHttpRepoSpec(repo.spec)) {
    return <HttpRepositoryUrl url={urlOrRegistry} />;
  }
  return <GitRepositoryLink url={urlOrRegistry} />;
};

const getImagePlacementLabel = (t: TFunction, spec: OciRepoSpec) => {
  const placementMode = getOciPlacementModeFromSpec(spec);
  switch (placementMode) {
    case OciPlacementMode.Namespace:
      return t('Group by image name');
    case OciPlacementMode.Repository:
      return t('Fixed repository path');
    default:
      return t('Mirror source image path');
  }
};

const DetailsTab = ({ repoDetails }: { repoDetails: Repository }) => {
  const { t } = useTranslation();

  const spec = repoDetails.spec;
  const repoLabel = getRepoTypeLabel(t, spec.type);
  const isOciRepo = isOciRepoSpec(spec);

  return (
    <Card>
      <CardTitle>{t('Details')}</CardTitle>
      <CardBody>
        <Stack hasGutter>
          {isInstallationSeeded(repoDetails.metadata) && (
            <StackItem>
              <RepositorySeedAlert isExpandable />
            </StackItem>
          )}
          <StackItem>
            <DescriptionList columnModifier={{ lg: '3Col' }}>
              <DescriptionListGroup>
                <DescriptionListTerm>{t('Type')}</DescriptionListTerm>
                <DescriptionListDescription>{repoLabel}</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>{isOciRepo ? t('Registry') : t('URL')}</DescriptionListTerm>
                <DescriptionListDescription>
                  <RegistryOrUrl repo={repoDetails} />
                </DescriptionListDescription>
              </DescriptionListGroup>
              {isOciRepo && (
                <DescriptionListGroup>
                  <DescriptionListTerm>{t('Registry usage')}</DescriptionListTerm>
                  <DescriptionListDescription>{getOciAccessModeLabel(t, spec.accessMode)}</DescriptionListDescription>
                </DescriptionListGroup>
              )}
              {isOciRepo && (
                <DescriptionListGroup>
                  <DescriptionListTerm>
                    <LabelWithHelperText label={t('Device delivery')} content={<DeviceDeliveryHelpContent />} />
                  </DescriptionListTerm>
                  <DescriptionListDescription>
                    {spec.devicePullAccess ? (
                      <StatusDisplayContent level="success" label={t('Enabled')} />
                    ) : (
                      <StatusDisplayContent
                        level="custom"
                        customIcon={BanIcon}
                        customColor="var(--pf-t--global--text--color--subtle)"
                        label={t('Disabled')}
                      />
                    )}
                  </DescriptionListDescription>
                </DescriptionListGroup>
              )}
              {isInstallationSeeded(repoDetails.metadata) && (
                <DescriptionListGroup>
                  <DescriptionListTerm>
                    <LabelWithHelperText
                      label={t('Origin')}
                      content={t(
                        'Added automatically during installation. You can edit or delete it like any other repository.',
                      )}
                    />
                  </DescriptionListTerm>
                  <DescriptionListDescription>
                    <RepositorySeedBadge withTooltip={false} />
                  </DescriptionListDescription>
                </DescriptionListGroup>
              )}
              {isOciRepo && spec.deltaStorageTarget && (
                <DescriptionListGroup>
                  <DescriptionListTerm>{t('Delta storage')}</DescriptionListTerm>
                  <DescriptionListDescription>
                    <Label isCompact variant="outline" color="blue">
                      {t('Delta artifact storage enabled')}
                    </Label>
                  </DescriptionListDescription>
                </DescriptionListGroup>
              )}
              {isOciRepo && (
                <DescriptionListGroup>
                  <DescriptionListTerm>{t('Image placement')}</DescriptionListTerm>
                  <DescriptionListDescription>{getImagePlacementLabel(t, spec)}</DescriptionListDescription>
                </DescriptionListGroup>
              )}
              <DescriptionListGroup>
                <DescriptionListTerm>{t('Status')}</DescriptionListTerm>
                <DescriptionListDescription>
                  {' '}
                  {repoDetails ? (
                    <RepositoryStatus repository={repoDetails} data-testid="repository-details-sync-status" />
                  ) : (
                    '-'
                  )}
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>{t('Privacy')}</DescriptionListTerm>
                <DescriptionListDescription>
                  <RepoPrivacy repo={repoDetails} />
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>{t('Last transition')}</DescriptionListTerm>
                <DescriptionListDescription>
                  {repoDetails ? getLastTransitionTimeText(repoDetails, t).text : '-'}
                </DescriptionListDescription>
              </DescriptionListGroup>
            </DescriptionList>
          </StackItem>
        </Stack>
      </CardBody>
    </Card>
  );
};

export default DetailsTab;
