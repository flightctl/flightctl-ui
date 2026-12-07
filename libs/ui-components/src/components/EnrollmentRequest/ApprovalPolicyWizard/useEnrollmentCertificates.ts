import * as React from 'react';

import { type CertificateSigningRequest, type CertificateSigningRequestList } from '@flightctl/types';

import { useFetch } from '../../../hooks/useFetch';
import { fetchAllListItems } from '../../../utils/listPaging';
import { isEnrollmentCertificate } from '../../../utils/status/certificateSigningRequest';

// Largest page the API accepts: unrelated CSRs share the list, so use the fewest requests possible
const MAX_LIMIT = 1000;

/** Loads every enrollment credential. The API cannot filter CSRs by signer, so it is done client-side. */
export const useEnrollmentCertificates = (): [CertificateSigningRequest[], boolean, unknown] => {
  const { get } = useFetch();
  const [certificates, setCertificates] = React.useState<CertificateSigningRequest[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<unknown>();

  React.useEffect(() => {
    const abortController = new AbortController();
    const load = async () => {
      try {
        const all = await fetchAllListItems<CertificateSigningRequest>(async (token) => {
          const params = new URLSearchParams({ fieldSelector: '!metadata.owner', limit: `${MAX_LIMIT}` });
          if (token) {
            params.set('continue', token);
          }
          return get<CertificateSigningRequestList>(
            `certificatesigningrequests?${params.toString()}`,
            abortController.signal,
          );
        });
        setCertificates(all.filter(isEnrollmentCertificate));
      } catch (err) {
        if (!abortController.signal.aborted) {
          setError(err);
        }
      } finally {
        if (!abortController.signal.aborted) {
          setIsLoading(false);
        }
      }
    };
    load();
    return () => abortController.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [certificates, isLoading, error];
};
