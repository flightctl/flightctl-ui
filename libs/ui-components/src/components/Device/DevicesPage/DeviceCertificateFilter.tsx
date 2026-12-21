import * as React from 'react';
import {
  MenuSearch,
  MenuSearchInput,
  MenuToggle,
  SearchInput,
  Select,
  SelectList,
  SelectOption,
} from '@patternfly/react-core';

import { type CertificateSigningRequestList } from '@flightctl/types';

import { useFetchOnce } from '../../../hooks/useFetchOnce';
import { useTranslation } from '../../../hooks/useTranslation';
import { RESOURCE, VERB } from '../../../types/rbac';
import { getAllCertificateSigningRequestsEndpoint } from '../../../utils/enrollmentEndpoints';
import { isValidEnrollmentCertificateFilter } from '../../../utils/status/devices';
import { usePermissionsContext } from '../../common/PermissionsContext';

type DeviceCertificateFilterProps = {
  /** Name of the selected certificate, from the URL. */
  value?: string;
  onSelect: (name: string) => void;
  /** Reports why a typed name was rejected, or undefined once it is valid or cleared. */
  onError: (error: string | undefined) => void;
};

/** Used when the certificates cannot be listed: the exact name is applied when the user presses Enter. */
const CertificateNameInput = ({ value, onSelect, onError }: DeviceCertificateFilterProps) => {
  const { t } = useTranslation();
  const [draft, setDraft] = React.useState(value || '');
  React.useEffect(() => setDraft(value || ''), [value]);

  return (
    <SearchInput
      aria-label={t('Exact certificate name')}
      placeholder={t('Enter exact certificate name')}
      value={draft}
      onChange={(_event, newDraft) => {
        setDraft(newDraft);
        onError(undefined);
      }}
      onSearch={(_event, newValue) => {
        const name = newValue.trim();
        if (!name || isValidEnrollmentCertificateFilter(name)) {
          onError(undefined);
          onSelect(name);
        } else {
          onError(t('Enter a valid certificate name, with lowercase letters, numbers, hyphens (-) and dots (.) only.'));
        }
      }}
      onClear={() => {
        setDraft('');
        onError(undefined);
        onSelect('');
      }}
    />
  );
};

/** Lists the enrollment certificates, including revoked and expired ones, since devices may have used them. */
const CertificatePicker = ({ value, onSelect, onError }: DeviceCertificateFilterProps) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [list, isLoading, error] = useFetchOnce<CertificateSigningRequestList>(
    getAllCertificateSigningRequestsEndpoint(),
  );

  const names = (list?.items || []).map((csr) => csr.metadata.name as string);
  const search = query.trim().toLowerCase();
  const matches = names.filter((name) => name.toLowerCase().includes(search));

  // Without the list, the certificate can still be filtered by its exact name
  if (error) {
    return <CertificateNameInput value={value} onSelect={onSelect} onError={onError} />;
  }

  return (
    <Select
      isOpen={isOpen}
      selected={value}
      onOpenChange={setIsOpen}
      onSelect={(_event, selection) => {
        onSelect(String(selection));
        setIsOpen(false);
      }}
      toggle={(toggleRef) => (
        <MenuToggle
          ref={toggleRef}
          isExpanded={isOpen}
          onClick={() => {
            setQuery('');
            setIsOpen(!isOpen);
          }}
          style={{ minWidth: '250px' }}
          data-testid="device-certificate-filter"
        >
          {value || t('Select a certificate')}
        </MenuToggle>
      )}
    >
      <MenuSearch>
        <MenuSearchInput>
          <SearchInput
            aria-label={t('Search certificates')}
            placeholder={t('Search certificates')}
            value={query}
            onChange={(_event, newQuery) => setQuery(newQuery)}
          />
        </MenuSearchInput>
      </MenuSearch>
      <SelectList>
        {isLoading ? (
          <SelectOption isDisabled>{t('Loading certificates')}</SelectOption>
        ) : matches.length > 0 ? (
          matches.map((name) => (
            <SelectOption key={name} value={name}>
              {name}
            </SelectOption>
          ))
        ) : (
          <SelectOption isDisabled>{t('No certificates found')}</SelectOption>
        )}
      </SelectList>
    </Select>
  );
};

const DeviceCertificateFilter = (props: DeviceCertificateFilterProps) => {
  const { checkPermissions } = usePermissionsContext();
  const [canListCertificates] = checkPermissions([{ kind: RESOURCE.CERTIFICATE_SIGNING_REQUEST, verb: VERB.LIST }]);
  return canListCertificates ? <CertificatePicker {...props} /> : <CertificateNameInput {...props} />;
};

export default DeviceCertificateFilter;
