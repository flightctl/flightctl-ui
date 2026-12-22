import * as React from 'react';
import { type TFunction } from 'react-i18next';
import { Tbody } from '@patternfly/react-table';
import { EmptyStateBody, Label, LabelGroup, SelectList, SelectOption, ToolbarItem } from '@patternfly/react-core';
import { SearchIcon } from '@patternfly/react-icons/dist/js/icons/search-icon';

import { type EnrollmentRequest, ResourceKind } from '@flightctl/types';
import Table, { type ApiTableColumn } from '../Table/Table';
import TableActions from '../Table/TableActions';
import ListPageBody from '../ListPage/ListPageBody';
import { useDeleteListAction } from '../ListPage/ListPageActions';
import { useAppContext } from '../../hooks/useAppContext';
import { useFetch } from '../../hooks/useFetch';
import { useTranslation } from '../../hooks/useTranslation';
import { useTableSelect } from '../../hooks/useTableSelect';
import ApproveDeviceModal from '../modals/ApproveDeviceModal/ApproveDeviceModal';
import RejectRequestModal from '../modals/RejectRequestModal/RejectRequestModal';
import MassDeleteDeviceModal from '../modals/massModals/MassDeleteDeviceModal/MassDeleteDeviceModal';
import MassApproveDeviceModal from '../modals/massModals/MassApproveDeviceModal/MassApproveDeviceModal';
import EnrollmentRequestTableRow from '../EnrollmentRequest/EnrollmentRequestTableRow';
import EnrollmentRequestTableToolbar from './EnrollmentRequestTableToolbar';
import { RESOURCE, VERB } from '../../types/rbac';
import { usePermissionsContext } from '../common/PermissionsContext';
import ResourceListEmptyState from '../common/ResourceListEmptyState';
import { useEnrollmentRequests } from './useEnrollmentRequests';
import TablePagination from '../Table/TablePagination';
import { EnrollmentRequestStatus, getApprovalStatus } from '../../utils/status/enrollmentRequest';
import { isNotFoundError } from '../../utils/error';
import {
  DEFAULT_ENROLLMENT_REQUEST_STATUSES,
  getParamsWithDefaultEnrollmentRequestStatuses,
  parseEnrollmentRequestCertificate,
  parseEnrollmentRequestStatuses,
  setEnrollmentRequestCertificateInParams,
  setEnrollmentRequestStatusesInParams,
} from './enrollmentRequestFilters';
import { type DeleteGuardResult } from '../modals/DeleteModal/DeleteModal';

const EnrollmentRequestEmptyState = () => {
  const { t } = useTranslation();
  return (
    <ResourceListEmptyState icon={SearchIcon} titleText={t('No device onboarding requests yet')}>
      <EmptyStateBody>{t('Requests will appear here after a device submits an onboarding request.')}</EmptyStateBody>
    </ResourceListEmptyState>
  );
};

export const getEnrollmentRequestTableColumns = (t: TFunction): ApiTableColumn[] => [
  {
    name: t('Alias'),
  },
  {
    name: t('Name'),
  },
  {
    name: t('Request status'),
  },
  {
    name: t('Decision'),
  },
  {
    name: t('Certificate'),
  },
  {
    name: t('Approved by policy'),
  },
  {
    name: t('Submitted'),
  },
  {
    id: 'review',
    name: '',
    thProps: { screenReaderText: t('Review request') },
  },
];

type EnrollmentRequestListProps = {
  refetchDevices?: VoidFunction;
};

const enrollmentRequestListPermissions = [
  { kind: RESOURCE.ENROLLMENT_REQUEST_APPROVAL, verb: VERB.UPDATE },
  { kind: RESOURCE.ENROLLMENT_REQUEST, verb: VERB.DELETE },
  { kind: RESOURCE.ENROLLMENT_APPROVAL_POLICY, verb: VERB.GET },
];

const EnrollmentRequestList = ({ refetchDevices }: EnrollmentRequestListProps) => {
  const { t } = useTranslation();
  const { checkPermissions } = usePermissionsContext();
  const [canApprove, canDelete, canGetPolicy] = checkPermissions(enrollmentRequestListPermissions);
  const { remove, get } = useFetch();
  const {
    router: { useSearchParams },
  } = useAppContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = React.useState<string>('');
  // When the list opens without a status filter in the URL, it shows the requests that need review.
  // A status filter in the URL, such as from a bookmark, is respected. Until the default is in the URL,
  // it is used directly, so that other requests are not fetched and shown first.
  const isApplyingDefaultStatusesRef = React.useRef(true);
  const selectedStatuses = React.useMemo(() => {
    const statuses = parseEnrollmentRequestStatuses(searchParams);
    return isApplyingDefaultStatusesRef.current && statuses.length === 0
      ? DEFAULT_ENROLLMENT_REQUEST_STATUSES
      : statuses;
  }, [searchParams]);
  React.useEffect(() => {
    if (!isApplyingDefaultStatusesRef.current) {
      return;
    }
    isApplyingDefaultStatusesRef.current = false;
    const paramsWithDefault = getParamsWithDefaultEnrollmentRequestStatuses(searchParams);
    if (paramsWithDefault) {
      setSearchParams(paramsWithDefault, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const setSelectedStatuses = React.useCallback(
    (statuses: EnrollmentRequestStatus[] | ((current: EnrollmentRequestStatus[]) => EnrollmentRequestStatus[])) => {
      const nextStatuses = typeof statuses === 'function' ? statuses(selectedStatuses) : statuses;
      setSearchParams(setEnrollmentRequestStatusesInParams(searchParams, nextStatuses), { replace: true });
    },
    [searchParams, selectedStatuses, setSearchParams],
  );

  const certificateFilter = React.useMemo(() => parseEnrollmentRequestCertificate(searchParams), [searchParams]);
  const clearCertificateFilter = React.useCallback(
    () => setSearchParams(setEnrollmentRequestCertificateInParams(searchParams, undefined), { replace: true }),
    [searchParams, setSearchParams],
  );

  const enrollmentColumns = React.useMemo(() => getEnrollmentRequestTableColumns(t), [t]);
  const [enrollmentRequests, isLoading, error, refetch, pagination] = useEnrollmentRequests(
    search,
    selectedStatuses,
    certificateFilter,
  );
  const itemCount = enrollmentRequests.length;

  const refetchWithDevices = () => {
    refetch();
    refetchDevices?.();
  };

  const [approvingErId, setApprovingErId] = React.useState<string>();
  const [rejectingErId, setRejectingErId] = React.useState<string>();
  const [isMassDeleteModalOpen, setIsMassDeleteModalOpen] = React.useState(false);
  const [isMassApproveModalOpen, setIsMassApproveModalOpen] = React.useState(false);

  const { onRowSelect, hasSelectedRows, isAllSelected, isRowSelected, setAllSelected } = useTableSelect();

  // Clear bulk selection whenever the filter changes (including via URL navigation) so an
  // "all selected" state can't carry into a bulk action over a different result set.
  const filterSignature = `${search}|${selectedStatuses.slice().sort().join(',')}|${certificateFilter || ''}`;
  const prevFilterSignatureRef = React.useRef(filterSignature);
  React.useEffect(() => {
    if (prevFilterSignatureRef.current !== filterSignature) {
      prevFilterSignatureRef.current = filterSignature;
      setAllSelected(false);
    }
  }, [filterSignature, setAllSelected]);

  const deleteGuard = React.useCallback(
    async (enrollmentId: string): Promise<DeleteGuardResult> => {
      try {
        await get(`devices/${enrollmentId}`);
        return {
          allowed: false,
          message: t('This onboarding request is linked to a live device and cannot be deleted at this point'),
        };
      } catch (err) {
        if (isNotFoundError(err)) {
          return { allowed: true };
        }
        // Inconclusive errors (network, 5xx, 403): fail closed — do not offer delete.
        return {
          allowed: false,
          message: t('Unable to verify whether this request is linked to a device. Try again later.'),
        };
      }
    },
    [get, t],
  );

  const { action: deleteAction, modal: deleteModal } = useDeleteListAction({
    resourceType: ResourceKind.ENROLLMENT_REQUEST,
    onConfirm: async (enrollmentId: string) => {
      await remove(`enrollmentrequests/${enrollmentId}`);
      refetch();
    },
    deleteGuard,
  });

  const onToggleStatus = (status: EnrollmentRequestStatus) => {
    setSelectedStatuses((current) =>
      current.includes(status) ? current.filter((item) => item !== status) : [...current, status],
    );
  };

  const hasFilters = !!search || selectedStatuses.length > 0 || !!certificateFilter;
  const isInitialUnfilteredLoad = !hasFilters && itemCount === 0 && isLoading;

  const isSelectableRow = (er: EnrollmentRequest) => getApprovalStatus(er) !== EnrollmentRequestStatus.Approved;
  const isRowSelectedForActions = (er: EnrollmentRequest) => isSelectableRow(er) && isRowSelected(er);
  const selectedPendingEnrollments = enrollmentRequests.filter(
    (er) => isRowSelectedForActions(er) && getApprovalStatus(er) === EnrollmentRequestStatus.Pending,
  );

  const currentEnrollmentRequest = enrollmentRequests.find((er) => er.metadata.name === approvingErId);
  const rejectingEnrollmentRequest = enrollmentRequests.find((er) => er.metadata.name === rejectingErId);

  const listBody = (
    <ListPageBody error={error} loading={isInitialUnfilteredLoad} loadingTestId="pending-enrollment-requests-loading">
      <EnrollmentRequestTableToolbar
        search={search}
        setSearch={setSearch}
        enrollments={enrollmentRequests}
        selectedStatuses={selectedStatuses}
        onToggleStatus={onToggleStatus}
      >
        {(canApprove || canDelete) && (
          <ToolbarItem>
            <TableActions isDisabled={!hasSelectedRows}>
              <SelectList>
                {canApprove && (
                  <SelectOption
                    isDisabled={selectedPendingEnrollments.length === 0}
                    onClick={() => setIsMassApproveModalOpen(true)}
                  >
                    {t('Approve')}
                  </SelectOption>
                )}
                {canDelete && <SelectOption onClick={() => setIsMassDeleteModalOpen(true)}>{t('Delete')}</SelectOption>}
              </SelectList>
            </TableActions>
          </ToolbarItem>
        )}
      </EnrollmentRequestTableToolbar>
      {certificateFilter && (
        <LabelGroup
          categoryName={t('Certificate')}
          isClosable
          closeBtnAriaLabel={t('Clear the certificate filter')}
          onClick={clearCertificateFilter}
          className="pf-v6-u-mb-md"
        >
          <Label
            variant="outline"
            onClose={clearCertificateFilter}
            closeBtnAriaLabel={t('Remove {{name}}', { name: certificateFilter })}
            data-testid="enrollment-request-certificate-filter"
          >
            {certificateFilter}
          </Label>
        </LabelGroup>
      )}
      <Table
        aria-label={t('Table for onboarding requests')}
        loading={isLoading}
        columns={enrollmentColumns}
        emptyData={itemCount === 0}
        clearFilters={() => {
          setSearch('');
          // Both filters live in the URL: remove them in a single update so neither one is restored
          const withoutStatuses = setEnrollmentRequestStatusesInParams(searchParams, []);
          setSearchParams(setEnrollmentRequestCertificateInParams(withoutStatuses, undefined), { replace: true });
        }}
        hasFilters={hasFilters}
        isAllSelected={isAllSelected}
        onSelectAll={setAllSelected}
      >
        <Tbody>
          {enrollmentRequests.map((er, index) => {
            const name = er.metadata.name as string;
            return (
              <EnrollmentRequestTableRow
                key={name || ''}
                er={er}
                deleteAction={deleteAction}
                onRowSelect={onRowSelect}
                isRowSelected={isRowSelectedForActions}
                rowIndex={index}
                onApprove={() => {
                  setApprovingErId(name);
                }}
                onReject={() => {
                  setRejectingErId(name);
                }}
                canApprove={canApprove}
                canDelete={canDelete}
                canGetPolicy={canGetPolicy}
              />
            );
          })}
        </Tbody>
      </Table>
      <TablePagination pagination={pagination} isUpdating={isLoading} />
      {itemCount === 0 && !isLoading && !hasFilters && <EnrollmentRequestEmptyState />}
      {deleteModal}
      {rejectingEnrollmentRequest && (
        <RejectRequestModal
          enrollmentRequest={rejectingEnrollmentRequest}
          onClose={(isRejected) => {
            setRejectingErId(undefined);
            if (isRejected) {
              refetchWithDevices();
            }
          }}
        />
      )}
      {currentEnrollmentRequest && (
        <ApproveDeviceModal
          enrollmentRequest={currentEnrollmentRequest}
          onClose={(updateList) => {
            setApprovingErId(undefined);
            if (updateList) {
              refetchWithDevices();
            }
          }}
        />
      )}
      {isMassDeleteModalOpen && (
        <MassDeleteDeviceModal
          onClose={() => setIsMassDeleteModalOpen(false)}
          resources={enrollmentRequests.filter(isRowSelectedForActions)}
          onDeleteSuccess={() => {
            setIsMassDeleteModalOpen(false);
            setAllSelected(false);
            refetch();
          }}
        />
      )}
      {isMassApproveModalOpen && (
        <MassApproveDeviceModal
          onClose={() => setIsMassApproveModalOpen(false)}
          pendingEnrollments={selectedPendingEnrollments}
          onApproveSuccess={() => {
            setAllSelected(false);
            setIsMassApproveModalOpen(false);
            refetchWithDevices();
          }}
        />
      )}
    </ListPageBody>
  );

  return <div data-testid="pending-enrollment-requests-section">{listBody}</div>;
};

export default EnrollmentRequestList;
