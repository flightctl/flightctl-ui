import * as React from 'react';
import { Td, Tr } from '@patternfly/react-table';

import { useTranslation } from '../../../../../hooks/useTranslation';
import ResourceLink from '../../../../common/ResourceLink';
import { PreviewButton, SeeHowItLooksPreview } from '../../../guide/SeeHowItLooksPreview';
import { ListPreviewTable } from '../../../guide/ListPreviewTable';
import type { ApiTableColumn } from '../../../../Table/Table';
import { getEnrollmentRequestTableColumns } from '../../../../EnrollmentRequest/EnrollmentRequestList';

const enrollmentRequestId = 'mul6f5j1qiak0nsm9bl4n3f32bo4eub6oemntql56daoupdli2n0';

const PendingDeviceListPreviewRow = ({ columns }: { columns: ApiTableColumn[] }) => {
  const { t } = useTranslation();

  return (
    <Tr data-testid="example-enrollment-request-row">
      <Td dataLabel={columns[0].name}>
        <PreviewButton title={t('Needs review')} />
      </Td>
      <Td dataLabel={columns[1].name}>
        <ResourceLink id={enrollmentRequestId} />
      </Td>
      <Td dataLabel={columns[2].name}>{t('Needs review')}</Td>
      <Td dataLabel={columns[3].name}>{t('No matching policy')}</Td>
      <Td dataLabel={columns[4].name}>{t('2 hours ago')}</Td>
      <Td dataLabel={t('Review request')}>
        <PreviewButton title={t('Review request')} />
      </Td>
      <Td dataLabel={t('Approve')}>
        <PreviewButton title={t('Approve')} />
      </Td>
    </Tr>
  );
};

const PendingDeviceListPreview = () => {
  const { t } = useTranslation();

  const columns = React.useMemo(
    () =>
      getEnrollmentRequestTableColumns(t).concat({
        id: 'approve',
        name: '',
        thProps: { screenReaderText: t('Approve') },
      }),
    [t],
  );

  return (
    <SeeHowItLooksPreview title={t('Onboarding requests')}>
      <ListPreviewTable columns={columns}>
        <PendingDeviceListPreviewRow columns={columns} />
      </ListPreviewTable>
    </SeeHowItLooksPreview>
  );
};

export default PendingDeviceListPreview;
