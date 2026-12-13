import * as React from 'react';

import { type CertificateSigningRequest, type CertificateSigningRequestList } from '@flightctl/types';

import { useFetchPeriodically } from '../../hooks/useFetchPeriodically';
import { getAllCertificateSigningRequestsEndpoint } from '../../utils/enrollmentEndpoints';
import {
  CertificateSigningRequestDisplayStatus,
  getCertificateStatusKey,
} from '../../utils/status/certificateSigningRequest';

const endpoint = getAllCertificateSigningRequestsEndpoint();

/**
 * Loads the enrollment certificates that are active, i.e. the ones a policy can be bound to.
 * The server filters them by the deployment's enrollment signer.
 */
export const useActiveEnrollmentCertificates = (): [CertificateSigningRequest[], boolean, unknown] => {
  const [list, isLoading, error] = useFetchPeriodically<CertificateSigningRequestList>({ endpoint });
  const items = list?.items;
  const activeCertificates = React.useMemo(
    () => (items || []).filter((csr) => getCertificateStatusKey(csr) === CertificateSigningRequestDisplayStatus.Active),
    [items],
  );
  return [activeCertificates, isLoading, error];
};
