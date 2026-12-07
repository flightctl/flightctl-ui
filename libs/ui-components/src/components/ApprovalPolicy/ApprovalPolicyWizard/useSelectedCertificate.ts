import * as React from 'react';

import { type CertificateSigningRequest } from '@flightctl/types';

import { useFetch } from '../../../hooks/useFetch';

export type SelectedCertificate = [CertificateSigningRequest | undefined, boolean, unknown];

/** Fetches the selected enrollment certificate, so its expiry data is fresh whenever the selection changes. */
export const useSelectedCertificate = (certificateName: string): SelectedCertificate => {
  const { get } = useFetch();
  const [csr, setCsr] = React.useState<CertificateSigningRequest>();
  const [loadedName, setLoadedName] = React.useState<string>();
  const [error, setError] = React.useState<unknown>();

  React.useEffect(() => {
    if (!certificateName) {
      setCsr(undefined);
      setLoadedName(undefined);
      setError(undefined);
      return;
    }
    const abortController = new AbortController();
    const load = async () => {
      try {
        const result = await get<CertificateSigningRequest>(
          `certificatesigningrequests/${certificateName}`,
          abortController.signal,
        );
        setCsr(result);
        setError(undefined);
      } catch (err) {
        if (!abortController.signal.aborted) {
          setCsr(undefined);
          setError(err);
        }
      } finally {
        if (!abortController.signal.aborted) {
          setLoadedName(certificateName);
        }
      }
    };
    load();
    return () => abortController.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certificateName]);

  const isLoading = !!certificateName && loadedName !== certificateName;
  return [csr, isLoading, error];
};
