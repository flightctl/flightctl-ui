import { PAGE_SIZE } from '../constants';

/** The server resolves the enrollment signer of the deployment, so the signer name is not needed here. */
export const ENROLLMENT_CREDENTIAL_SELECTOR = 'enrollmentCredential=true';

/** One page of the enrollment certificates (CSRs whose signer is the enrollment signer). */
export const getCertificateSigningRequestsEndpoint = (nextContinue?: string) => {
  const params = new URLSearchParams({ fieldSelector: ENROLLMENT_CREDENTIAL_SELECTOR, limit: `${PAGE_SIZE}` });
  if (nextContinue) {
    params.set('continue', nextContinue);
  }
  return `certificatesigningrequests?${params.toString()}`;
};

/** The enrollment certificates, in the single page that the API returns when no limit is given. */
export const getAllCertificateSigningRequestsEndpoint = () => {
  const params = new URLSearchParams({ fieldSelector: ENROLLMENT_CREDENTIAL_SELECTOR });
  return `certificatesigningrequests?${params.toString()}`;
};

/** The policies bound to any of the certificates, with the `spec.certificateName` field selector. */
export const getCertificatePoliciesEndpoint = (certificateNames: string[]) => {
  const selector =
    certificateNames.length === 1
      ? `spec.certificateName=${certificateNames[0]}`
      : `spec.certificateName in (${certificateNames.join(',')})`;
  const params = new URLSearchParams({ fieldSelector: selector });
  return `enrollmentapprovalpolicies?${params.toString()}`;
};
