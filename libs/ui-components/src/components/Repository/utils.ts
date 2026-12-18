import type { Repository } from '@flightctl/types';

export const INSTALLATION_SEED_ANNOTATION = 'flightctl.io/installation-seed';

/** True when the Repository was seeded from installation credentials. */
export const isInstallationSeeded = (metadata: Repository['metadata']): boolean =>
  INSTALLATION_SEED_ANNOTATION in (metadata.annotations ?? {});
