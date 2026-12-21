import { describe, expect, it } from 'vitest';

import type { ObjectMeta, Repository } from '@flightctl/types';

import { INSTALLATION_SEED_ANNOTATION, isInstallationSeeded } from './utils';

const seededMetadata = (value: string): ObjectMeta => ({
  name: 'installation-registry-redhat-io',
  annotations: { [INSTALLATION_SEED_ANNOTATION]: value },
});

describe('repository seed origin', () => {
  it('detects a seed for the Red Hat registry', () => {
    expect(isInstallationSeeded(seededMetadata('registry.redhat.io'))).toBe(true);
  });

  it('detects a seed for another registry', () => {
    expect(isInstallationSeeded(seededMetadata('quay.io'))).toBe(true);
  });

  it('detects a seed regardless of the annotation value', () => {
    expect(isInstallationSeeded(seededMetadata(''))).toBe(true);
  });

  it('does not detect a seed when annotations are absent', () => {
    expect(isInstallationSeeded({ name: 'my-repo' })).toBe(false);
  });

  it('does not detect a seed from an unrelated annotation', () => {
    expect(
      isInstallationSeeded({
        name: 'my-repo',
        annotations: { 'flightctl.io/other': 'registry.redhat.io' },
      }),
    ).toBe(false);
  });

  it('does not detect a seed by name or registry alone', () => {
    const metadata: Repository['metadata'] = {
      name: 'installation-registry-redhat-io',
    };
    expect(isInstallationSeeded(metadata)).toBe(false);
  });
});
