import * as React from 'react';
import { DropdownItem, Grid, GridItem, Tab } from '@patternfly/react-core';

import { useFetchPeriodically } from '../../../hooks/useFetchPeriodically';
import { RepoSpecType, type Repository, ResourceKind } from '@flightctl/types';

import DetailsPage from '../../DetailsPage/DetailsPage';
import DetailsPageActions from '../../DetailsPage/DetailsPageActions';
import RepositoryGeneralDetailsCard from './RepositoryGeneralDetailsCard';
import RepositoryResourceSyncsCard from './RepositoryResourceSyncsCard';
import DeleteRepositoryModal from './DeleteRepositoryModal';
import RepositorySeedAlert from '../RepositorySeedAlert';
import RepositorySeedBadge from '../RepositorySeedBadge';
import { isInstallationSeeded } from '../utils';
import { useTranslation } from '../../../hooks/useTranslation';
import { ROUTE, useNavigate } from '../../../hooks/useNavigate';
import { useAppContext } from '../../../hooks/useAppContext';
import { usePermissionsContext } from '../../common/PermissionsContext';
import { RESOURCE, VERB } from '../../../types/rbac';
import PageWithPermissions from '../../common/PageWithPermissions';
import YamlEditor from '../../common/CodeEditor/YamlEditor';
import EventsCard from '../../Events/EventsCard';
import TabsNav from '../../TabsNav/TabsNav';
import ActionsDropdownList from '../../common/ActionsDropdownList';

const repositoryDetailsPermissions = [
  { kind: RESOURCE.REPOSITORY, verb: VERB.DELETE },
  { kind: RESOURCE.REPOSITORY, verb: VERB.PATCH },
  { kind: RESOURCE.RESOURCE_SYNC, verb: VERB.LIST },
];
const RepositoryDetails = () => {
  const { t } = useTranslation();
  const {
    router: { useParams, Routes, Route, Navigate },
  } = useAppContext();
  const { repositoryId } = useParams() as { repositoryId: string };
  const [repoDetails, isLoading, error, refetch] = useFetchPeriodically<Required<Repository>>({
    endpoint: `repositories/${repositoryId}`,
  });
  const [isDeleteModalOpen, setIsDeleteModalOpen] = React.useState<boolean>(false);

  const navigate = useNavigate();

  const onDeleteSuccess = () => {
    navigate(ROUTE.REPOSITORIES);
  };

  const { checkPermissions } = usePermissionsContext();
  const [canDelete, canEdit, canListRS] = checkPermissions(repositoryDetailsPermissions);

  return (
    <DetailsPage
      loading={isLoading}
      error={error}
      id={repositoryId}
      title={
        repoDetails && (
          <>
            {repoDetails.metadata.name as string}
            {isInstallationSeeded(repoDetails.metadata) && (
              <span className="pf-v6-u-ml-sm">
                <RepositorySeedBadge withTooltip />
              </span>
            )}
          </>
        )
      }
      resourceLink={ROUTE.REPOSITORIES}
      resourceType="Repositories"
      resourceTypeLabel={t('Repositories')}
      actions={
        (canDelete || canEdit) && (
          <DetailsPageActions>
            <ActionsDropdownList>
              {canEdit && (
                <ActionsDropdownList.Item>
                  <DropdownItem onClick={() => navigate({ route: ROUTE.REPO_EDIT, postfix: repositoryId })}>
                    {t('Edit repository')}
                  </DropdownItem>
                </ActionsDropdownList.Item>
              )}
              {canDelete && (
                <ActionsDropdownList.Item isDanger>
                  <DropdownItem onClick={() => setIsDeleteModalOpen(true)}>{t('Delete repository')}</DropdownItem>
                </ActionsDropdownList.Item>
              )}
            </ActionsDropdownList>
          </DetailsPageActions>
        )
      }
      nav={
        <TabsNav aria-label="Repository details tabs" tabKeys={['details', 'yaml']}>
          <Tab eventKey="details" title={t('Details')} />
          <Tab eventKey="yaml" title={t('YAML')} />
        </TabsNav>
      }
    >
      {repoDetails && (
        <>
          <Routes>
            <Route index element={<Navigate to="details" replace />} />

            <Route
              path="details"
              element={
                <Grid hasGutter>
                  <GridItem md={9}>
                    <Grid hasGutter>
                      {isInstallationSeeded(repoDetails.metadata) && (
                        <GridItem>
                          <RepositorySeedAlert isExpandable />
                        </GridItem>
                      )}
                      <GridItem>
                        <RepositoryGeneralDetailsCard repoDetails={repoDetails} />
                      </GridItem>
                      {canListRS && repoDetails.spec.type === RepoSpecType.RepoSpecTypeGit && (
                        <GridItem>
                          <RepositoryResourceSyncsCard repositoryId={repositoryId} />
                        </GridItem>
                      )}
                    </Grid>
                  </GridItem>

                  <GridItem md={3}>
                    <EventsCard kind={ResourceKind.REPOSITORY} objId={repositoryId} />
                  </GridItem>
                </Grid>
              }
            />
            <Route path="yaml" element={<YamlEditor apiObj={repoDetails} refetch={refetch} canEdit={canEdit} />} />
          </Routes>
          {isDeleteModalOpen && (
            <DeleteRepositoryModal
              onClose={() => setIsDeleteModalOpen(false)}
              onDeleteSuccess={onDeleteSuccess}
              repositoryId={repositoryId}
            />
          )}
        </>
      )}
    </DetailsPage>
  );
};

const RepositoryDetailsWithPermissions = () => {
  const { checkPermissions, loading } = usePermissionsContext();
  const [allowed] = checkPermissions([{ kind: RESOURCE.REPOSITORY, verb: VERB.GET }]);
  return (
    <PageWithPermissions allowed={allowed} loading={loading}>
      <RepositoryDetails />
    </PageWithPermissions>
  );
};

export default RepositoryDetailsWithPermissions;
