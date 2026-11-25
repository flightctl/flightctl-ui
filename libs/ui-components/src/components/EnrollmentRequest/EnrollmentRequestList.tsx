import * as React from 'react';
import { type TFunction } from 'react-i18next';
import { Tbody } from '@patternfly/react-table';
import { SelectList, SelectOption, ToolbarItem } from '@patternfly/react-core';
import { MicrochipIcon } from '@patternfly/react-icons/dist/js/icons';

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
import { parseEnrollmentRequestStatuses, setEnrollmentRequestStatusesInParams } from './enrollmentRequestFilters';

const EnrollmentRequestEmptyState = () => {
  const { t } = useTranslation();
  return <ResourceListEmptyState icon={MicrochipIcon} titleText={t('No onboarding requests here!')} />;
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
  { kind: RESOURCE.ENROLLMENT_REQUEST_APPROVAL, verb: VERB.POST },
  { kind: RESOURCE.ENROLLMENT_REQUEST, verb: VERB.DELETE },
];

const linkedDeviceMessage = (t: TFunction) =>
  t('This Onboarding request is linked to a live device and cannot be deleted at this point');

const EnrollmentRequestList = ({ refetchDevices }: EnrollmentRequestListProps) => {
  const { t } = useTranslation();
  const { checkPermissions } = usePermissionsContext();
  const [canApprove, canDelete] = checkPermissions(enrollmentRequestListPermissions);
  const { remove, get } = useFetch();
  const {
    router: { useSearchParams },
  } = useAppContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = React.useState<string>('');
  const selectedStatuses = React.useMemo(() => parseEnrollmentRequestStatuses(searchParams), [searchParams]);

  const setSelectedStatuses = React.useCallback(
    (statuses: EnrollmentRequestStatus[] | ((current: EnrollmentRequestStatus[]) => EnrollmentRequestStatus[])) => {
      const nextStatuses = typeof statuses === 'function' ? statuses(selectedStatuses) : statuses;
      setSearchParams(setEnrollmentRequestStatusesInParams(searchParams, nextStatuses), { replace: true });
    },
    [searchParams, selectedStatuses, setSearchParams],
  );

  const enrollmentColumns = React.useMemo(() => getEnrollmentRequestTableColumns(t), [t]);
  const [enrollmentRequests, isLoading, error, refetch, pagination] = useEnrollmentRequests(search, selectedStatuses);
  const itemCount = enrollmentRequests.length;

  // Tri-state device-link probe for approved requests, keyed by request name:
  //   true  = linked to a live device (delete blocked)
  //   false = confirmed no device (404) -> deletable
  //   undefined = not yet probed, or a transient failure -> unknown, treated as blocked
  const [linkedDeviceByName, setLinkedDeviceByName] = React.useState<Record<string, boolean>>({});
  const linkedDeviceRef = React.useRef(linkedDeviceByName);
  linkedDeviceRef.current = linkedDeviceByName;

  React.useEffect(() => {
    let cancelled = false;
    const approvedNames = enrollmentRequests
      .filter((er) => getApprovalStatus(er) === EnrollmentRequestStatus.Approved)
      .map((er) => er.metadata.name as string)
      .filter(Boolean);
    const approvedSet = new Set(approvedNames);

    // Drop stale entries for requests that are no longer approved/present.
    const current = linkedDeviceRef.current;
    const prunedEntries = Object.entries(current).filter(([name]) => approvedSet.has(name));
    if (prunedEntries.length !== Object.keys(current).length) {
      setLinkedDeviceByName(Object.fromEntries(prunedEntries));
    }

    // Probe only names we don't yet have a confident answer for. Once everything is
    // resolved this effect is a no-op (no network calls) even though it runs each poll;
    // transient failures stay `undefined` and get retried on the next refresh.
    const unresolved = approvedNames.filter((name) => current[name] === undefined);
    if (unresolved.length === 0) {
      return;
    }

    void (async () => {
      const resolved: Array<readonly [string, boolean]> = [];
      await Promise.all(
        unresolved.map(async (name) => {
          try {
            await get(`devices/${name}`);
            resolved.push([name, true]);
          } catch (err) {
            // Only a 404 proves the device does not exist. Any other error (network, 5xx,
            // 403) is inconclusive, so leave the name unknown (blocked + retriable) instead
            // of marking it deletable.
            if (isNotFoundError(err)) {
              resolved.push([name, false]);
            }
          }
        }),
      );
      if (!cancelled && resolved.length > 0) {
        setLinkedDeviceByName((prev) => ({ ...prev, ...Object.fromEntries(resolved) }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enrollmentRequests, get]);

  const refetchWithDevices = () => {
    refetch();
    refetchDevices?.();
  };

  const [approvingErId, setApprovingErId] = React.useState<string>();
  const [isMassDeleteModalOpen, setIsMassDeleteModalOpen] = React.useState(false);
  const [isMassApproveModalOpen, setIsMassApproveModalOpen] = React.useState(false);

  const { onRowSelect, hasSelectedRows, isAllSelected, isRowSelected, setAllSelected } = useTableSelect();

  // Clear bulk selection whenever the filter changes (including via URL navigation) so an
  // "all selected" state can't carry into a bulk action over a different result set.
  const filterSignature = `${search}|${selectedStatuses.slice().sort().join(',')}`;
  const prevFilterSignatureRef = React.useRef(filterSignature);
  React.useEffect(() => {
    if (prevFilterSignatureRef.current !== filterSignature) {
      prevFilterSignatureRef.current = filterSignature;
      setAllSelected(false);
    }
  }, [filterSignature, setAllSelected]);

  const { action: deleteAction, modal: deleteModal } = useDeleteListAction({
    resourceType: ResourceKind.ENROLLMENT_REQUEST,
    onConfirm: async (enrollmentId: string) => {
      await remove(`enrollmentrequests/${enrollmentId}`);
      refetch();
    },
  });

  const onToggleStatus = (status: EnrollmentRequestStatus) => {
    setSelectedStatuses((current) =>
      current.includes(status) ? current.filter((item) => item !== status) : [...current, status],
    );
  };

  const hasFilters = !!search || selectedStatuses.length > 0;
  const isInitialUnfilteredLoad = !hasFilters && itemCount === 0 && isLoading;

  const isSelectableRow = (er: EnrollmentRequest) => getApprovalStatus(er) !== EnrollmentRequestStatus.Approved;
  const isRowSelectedForActions = (er: EnrollmentRequest) => isSelectableRow(er) && isRowSelected(er);

  const currentEnrollmentRequest = enrollmentRequests.find((er) => er.metadata.name === approvingErId);
  const blockedDeleteMessage = linkedDeviceMessage(t);
  const verifyingDeleteMessage = t('Verifying whether this request is linked to a device…');

  // Approved requests are deletable only once the probe confirms there is no device (false);
  // while still unknown (undefined / transient failure) deletion stays blocked (fail-closed).
  const canDeleteRequest = (er: EnrollmentRequest): boolean => {
    if (getApprovalStatus(er) !== EnrollmentRequestStatus.Approved) {
      return true;
    }
    return linkedDeviceByName[er.metadata.name as string] === false;
  };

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
                  <SelectOption onClick={() => setIsMassApproveModalOpen(true)}>{t('Approve')}</SelectOption>
                )}
                {canDelete && <SelectOption onClick={() => setIsMassDeleteModalOpen(true)}>{t('Delete')}</SelectOption>}
              </SelectList>
            </TableActions>
          </ToolbarItem>
        )}
      </EnrollmentRequestTableToolbar>
      <Table
        aria-label={t('Table for onboarding requests')}
        loading={isLoading}
        columns={enrollmentColumns}
        emptyData={itemCount === 0}
        clearFilters={() => {
          setSearch('');
          setSelectedStatuses([]);
        }}
        hasFilters={hasFilters}
        isAllSelected={isAllSelected}
        onSelectAll={setAllSelected}
      >
        <Tbody>
          {enrollmentRequests.map((er, index) => {
            const name = er.metadata.name as string;
            const canDeleteThisRow = canDeleteRequest(er);
            const deleteBlockedReason = canDeleteThisRow
              ? undefined
              : linkedDeviceByName[name] === true
                ? blockedDeleteMessage
                : verifyingDeleteMessage;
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
                canApprove={canApprove}
                canDelete={canDelete}
                canDeleteThisRow={canDeleteThisRow}
                deleteBlockedReason={deleteBlockedReason}
              />
            );
          })}
        </Tbody>
      </Table>
      <TablePagination pagination={pagination} isUpdating={isLoading} />
      {itemCount === 0 && !isLoading && !hasFilters && <EnrollmentRequestEmptyState />}
      {deleteModal}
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
          resources={enrollmentRequests.filter((er) => isRowSelectedForActions(er) && canDeleteRequest(er))}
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
          pendingEnrollments={enrollmentRequests.filter(isRowSelectedForActions)}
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
