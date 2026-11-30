import * as React from 'react';
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  Content,
  ContentVariants,
  EmptyState,
  Flex,
  FlexItem,
  PageSection,
  Spinner,
  Stack,
  StackItem,
  Title,
} from '@patternfly/react-core';
import { CatalogItemCategory } from '@flightctl/types/alpha';
import { load } from 'js-yaml';
import { Trans } from 'react-i18next';

import {
  type ApplicationProviderSpec,
  type Device,
  type Fleet,
  type ImageOrCatalogItemRefSpec,
  OsModeType,
  type PatchRequest,
} from '@flightctl/types';
import ErrorBoundary from '../../common/ErrorBoundary';
import { getErrorMessage } from '../../../utils/error';
import { buildCatalogItemRef, getAppCatalogItemRef, getAppPatches, getCurrentVersion } from '../../../utils/catalog';
import { useAppContext } from '../../../hooks/useAppContext';
import { useFetch } from '../../../hooks/useFetch';
import { Link, ROUTE, useNavigate } from '../../../hooks/useNavigate';
import { useTranslation } from '../../../hooks/useTranslation';
import { useCatalogItemFromParams } from '../useCatalogItemsLookup';
import { useFetchPeriodically } from '../../../hooks/useFetchPeriodically';
import { UpdateSuccessPageContent } from '../InstallWizard/UpdateSuccessPage';
import { usePermissionsContext } from '../../common/PermissionsContext';
import PageWithPermissions from '../../common/PageWithPermissions';
import { RESOURCE, VERB } from '../../../types/rbac';
import { CatalogItemLabel } from '../CatalogItemDetails';
import { getDeviceOsMode } from '../../../utils/capabilities';
import { appendJSONPatch } from '../../../utils/patches/patch';
import { type CatalogEditWizardMode, getEditWizardMode } from '../../../utils/catalog';
import { commonQueries } from '../../../utils/query';
import EditOsWizard from './EditOsWizard';
import EditAppWizard from './EditAppWizard';

type EditWizardProps = {
  mode: CatalogEditWizardMode;
  specPath: string;
  currentOsSpec: ImageOrCatalogItemRefSpec | undefined;
  currentApps: ApplicationProviderSpec[] | undefined;
  loading: boolean;
  error: unknown;
  resourceId: string;
  isDevice: boolean;
  hasPackageMode?: boolean;
  resourceName?: string;
  targetDevice?: Device;
  targetFleet?: Fleet;
};

const EditWizard = ({
  mode,
  specPath,
  currentOsSpec,
  currentApps,
  error,
  loading,
  resourceId,
  isDevice,
  hasPackageMode,
  resourceName,
  targetDevice,
  targetFleet,
}: EditWizardProps) => {
  const { t } = useTranslation();
  const { patch } = useFetch();
  const {
    router: { useParams },
  } = useAppContext();
  const params = useParams() as { catalogId: string; itemId: string };
  const { item: catalogItem, isLoading: catalogItemLoading, error: catalogItemErr } = useCatalogItemFromParams(params);

  const [isSuccess, setIsSuccess] = React.useState(false);
  const [isSpecUnchanged, setIsSpecUnchanged] = React.useState<boolean>(false);

  const {
    router: { useSearchParams },
  } = useAppContext();
  const [searchParams] = useSearchParams();
  const appName = searchParams.get('appName') || '';
  const version = searchParams.get('version') || '';
  const channel = searchParams.get('channel') || '';

  const navigate = useNavigate();

  let content: React.ReactNode;
  if (catalogItemErr) {
    content = (
      <Alert isInline variant="danger" title={t('Failed to load catalog item')}>
        {getErrorMessage(catalogItemErr)}
      </Alert>
    );
  } else if (error) {
    content = (
      <Alert isInline variant="danger" title={isDevice ? t('Failed to load device') : t('Failed to load fleet')}>
        {getErrorMessage(error)}
      </Alert>
    );
  } else if (catalogItemLoading || loading) {
    content = <EmptyState titleText={t('Loading')} headingLevel="h4" icon={Spinner} />;
  } else if (catalogItem?.spec.category === CatalogItemCategory.CatalogItemCategorySystem && hasPackageMode) {
    content = (
      <Alert
        isInline
        variant="danger"
        title={t('Device is in package mode. The catalog item cannot be deployed to this device.')}
      />
    );
  } else if (catalogItem?.spec.category === CatalogItemCategory.CatalogItemCategorySystem) {
    const osRef = currentOsSpec?.catalogItemRef;
    const currentVersion = getCurrentVersion(catalogItem, version, osRef);
    const currentChannel = channel || osRef?.channel || '';
    if (!currentVersion) {
      content = <Alert isInline variant="danger" title={t('Failed to find operating system')} />;
    } else {
      content = (
        <EditOsWizard
          mode={mode}
          isEdit={!version}
          catalogItem={catalogItem}
          currentChannel={currentChannel}
          currentVersion={currentVersion}
          version={version}
          channel={channel}
          targetDevice={targetDevice}
          targetFleet={targetFleet}
          onUpdate={async (catalogItemVersion, values) => {
            const allPatches: PatchRequest = [];
            appendJSONPatch({
              patches: allPatches,
              path: `${specPath}spec/os`,
              newValue: {
                catalogItemRef: buildCatalogItemRef({ catalogItem, catalogItemVersion, channel: values.channel }),
              },
              originalValue: currentOsSpec,
            });
            if (allPatches.length > 0) {
              await patch(`${isDevice ? 'devices' : 'fleets'}/${resourceId}`, allPatches);
              setIsSpecUnchanged(false);
            } else {
              setIsSpecUnchanged(true);
            }
            setIsSuccess(true);
          }}
        />
      );
    }
  } else if (catalogItem?.spec.category === CatalogItemCategory.CatalogItemCategoryApplication) {
    const appSpec = appName ? currentApps?.find((app) => app.name === appName) : undefined;

    if (!!appName && !appSpec) {
      content = <Alert isInline variant="danger" className="pf-v6-u-mt-md" title={t('Failed to find application')} />;
    } else {
      const appRef = appSpec ? getAppCatalogItemRef(appSpec) : undefined;
      const currentVersion = getCurrentVersion(catalogItem, version, appRef);
      const currentChannel = appRef?.channel || channel || '';

      if (!currentVersion) {
        content = <Alert isInline variant="danger" title={t('Failed to find application')} />;
      } else {
        content = (
          <EditAppWizard
            mode={mode}
            catalogItem={catalogItem}
            appSpec={appSpec}
            currentApps={currentApps}
            currentVersion={currentVersion}
            currentChannel={currentChannel}
            version={version}
            channel={channel}
            targetDevice={targetDevice}
            targetFleet={targetFleet}
            onUpdate={async (catalogItemVersion, values) => {
              const allPatches = getAppPatches({
                appName: values.appName,
                catalogItem,
                catalogItemVersion,
                channel: values.channel,
                currentApps,
                formValues:
                  values.configureVia === 'editor'
                    ? (load(values.editorContent) as Record<string, unknown>)
                    : values.formValues,
                specPath,
              });
              if (allPatches.length > 0) {
                await patch(`${isDevice ? 'devices' : 'fleets'}/${resourceId}`, allPatches);
                setIsSpecUnchanged(false);
              } else {
                setIsSpecUnchanged(true);
              }
              setIsSuccess(true);
            }}
          />
        );
      }
    }
  }

  const catalogItemEl = <CatalogItemLabel item={catalogItem} fallbackId={params.itemId} shortened />;
  let titleEl: React.ReactNode;
  if (version) {
    titleEl = <Trans t={t} i18nKey="Deploy <htmlElement/>" components={{ htmlElement: catalogItemEl }} />;
  } else {
    titleEl = <Trans t={t} i18nKey="Edit <htmlElement/>" components={{ htmlElement: catalogItemEl }} />;
  }

  return (
    <>
      <PageSection hasBodyWrapper={false} type="breadcrumb">
        <Breadcrumb>
          <BreadcrumbItem>
            <Link to={isDevice ? ROUTE.DEVICES : ROUTE.FLEETS}>{isDevice ? t('Devices') : t('Fleets')}</Link>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <Link to={{ route: isDevice ? ROUTE.DEVICE_DETAILS : ROUTE.FLEET_DETAILS, postfix: resourceId }}>
              {resourceName || resourceId}
            </Link>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <Link
              to={{ route: isDevice ? ROUTE.DEVICE_DETAILS : ROUTE.FLEET_DETAILS, postfix: `${resourceId}/catalog` }}
            >
              {t('Software catalog')}
            </Link>
          </BreadcrumbItem>
          <BreadcrumbItem isActive>
            <Flex gap={{ default: 'gapSm' }}>
              <FlexItem>{appName ? `(${appName}) ` : ''}</FlexItem>
              <FlexItem>{titleEl}</FlexItem>
            </Flex>
          </BreadcrumbItem>
        </Breadcrumb>
      </PageSection>
      <PageSection hasBodyWrapper={false}>
        <Stack>
          <StackItem>
            <Title headingLevel="h1" size="3xl">
              {titleEl}
            </Title>
          </StackItem>
          <StackItem>
            {catalogItem?.spec.shortDescription && (
              <Content component={ContentVariants.small}>{catalogItem.spec.shortDescription}</Content>
            )}
          </StackItem>
        </Stack>
      </PageSection>
      <PageSection hasBodyWrapper={false} type="wizard">
        <ErrorBoundary>
          {isSuccess ? (
            <UpdateSuccessPageContent isDevice={isDevice} isSpecUnchanged={isSpecUnchanged}>
              <Button
                variant="link"
                onClick={() => {
                  navigate({
                    route: isDevice ? ROUTE.DEVICE_DETAILS : ROUTE.FLEET_DETAILS,
                    postfix: `${resourceId}/catalog`,
                  });
                }}
              >
                {isDevice ? t('Return to device catalog') : t('Return to fleet catalog')}
              </Button>
            </UpdateSuccessPageContent>
          ) : (
            content
          )}
        </ErrorBoundary>
      </PageSection>
    </>
  );
};

const editWizardPermissions = [{ kind: RESOURCE.CATALOG_ITEM, verb: VERB.GET }];

export const EditDeviceWizard = () => {
  const {
    router: { useParams, useSearchParams },
  } = useAppContext();
  const { deviceId } = useParams() as { deviceId: string };
  const [searchParams] = useSearchParams();
  const mode = getEditWizardMode(searchParams.get('mode') || '');

  const { checkPermissions, loading: permissionsLoading } = usePermissionsContext();
  const [canGetItem] = checkPermissions(editWizardPermissions);

  const [device, loading, error] = useFetchPeriodically<Required<Device>>({
    endpoint: `devices/${deviceId}`,
  });

  const hasPackageMode = getDeviceOsMode(device?.status) === OsModeType.OsModePackage;
  return (
    <PageWithPermissions allowed={canGetItem} loading={permissionsLoading}>
      <EditWizard
        mode={mode}
        currentApps={device?.spec.applications}
        currentOsSpec={device?.spec.os}
        error={error}
        loading={loading}
        specPath="/"
        resourceId={deviceId}
        resourceName={device?.metadata.labels?.alias}
        isDevice
        hasPackageMode={hasPackageMode}
        targetDevice={device}
      />
    </PageWithPermissions>
  );
};

export const EditFleetWizard = () => {
  const {
    router: { useParams, useSearchParams },
  } = useAppContext();
  const { fleetId } = useParams() as { fleetId: string };
  const [searchParams] = useSearchParams();
  const mode = getEditWizardMode(searchParams.get('mode') || '');

  const { checkPermissions, loading: permissionsLoading } = usePermissionsContext();
  const [canGetItem] = checkPermissions(editWizardPermissions);

  const [fleet, loading, error] = useFetchPeriodically<Required<Fleet>>({
    endpoint: commonQueries.getFleetWithDevicesSummary(fleetId),
  });
  return (
    <PageWithPermissions allowed={canGetItem} loading={permissionsLoading}>
      <EditWizard
        mode={mode}
        currentApps={fleet?.spec.template.spec.applications}
        currentOsSpec={fleet?.spec.template.spec.os}
        error={error}
        loading={loading}
        specPath="/spec/template/"
        resourceId={fleetId}
        isDevice={false}
        targetFleet={fleet}
      />
    </PageWithPermissions>
  );
};
