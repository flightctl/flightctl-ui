import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { type DeviceGpu, type DeviceStatus, OsModeType } from '@flightctl/types';
import { DeviceFeatureBoolean } from '@flightctl/types/alpha';

import { deviceMeetsFeatureRequirements, getGpuLabel, getOsModeFeature } from './capabilities';

const t = ((key: string) => key) as unknown as TFunction;

describe('getGpuLabel', () => {
  it('joins vendor and model when both are present', () => {
    const gpu: DeviceGpu = { index: 0, vendor: 'NVIDIA', model: 'RTX 4090' };
    expect(getGpuLabel(gpu, t)).toBe('NVIDIA RTX 4090');
  });

  it('shows only the vendor when the model is missing', () => {
    const gpu: DeviceGpu = { index: 0, vendor: 'NVIDIA' };
    expect(getGpuLabel(gpu, t)).toBe('NVIDIA');
  });

  it('shows only the model when the vendor is missing', () => {
    const gpu: DeviceGpu = { index: 0, model: 'RTX 4090' };
    expect(getGpuLabel(gpu, t)).toBe('RTX 4090');
  });

  it('falls back to a placeholder when both vendor and model are missing', () => {
    const gpu: DeviceGpu = { index: 0 };
    expect(getGpuLabel(gpu, t)).toBe('Detected (details unavailable)');
  });

  it('falls back when vendor and model are empty strings', () => {
    const gpu: DeviceGpu = { index: 0, vendor: '', model: '' };
    expect(getGpuLabel(gpu, t)).toBe('Detected (details unavailable)');
  });
});

const image = OsModeType.OsModeImage;
const packageMode = OsModeType.OsModePackage;
const reportedTrue = DeviceFeatureBoolean.DeviceFeatureBooleanTrue;
const reportedFalse = DeviceFeatureBoolean.DeviceFeatureBooleanFalse;

const statusWithModes = (current?: OsModeType, legacy?: OsModeType): DeviceStatus =>
  ({
    systemInfo: {
      architecture: 'x86_64',
      bootID: 'test-boot',
      operatingSystem: 'Linux',
      agentVersion: '1.3.0',
      osMode: current,
    },
    capabilities: { osMode: legacy },
  }) as DeviceStatus;

const cases: {
  name: string;
  status: DeviceStatus | undefined;
  packageMode: boolean;
  feature: DeviceFeatureBoolean | undefined;
}[] = [
  {
    name: 'legacy image without systemInfo',
    status: { capabilities: { osMode: image } } as DeviceStatus,
    packageMode: false,
    feature: reportedTrue,
  },
  {
    name: 'legacy package without systemInfo',
    status: { capabilities: { osMode: packageMode } } as DeviceStatus,
    packageMode: true,
    feature: reportedFalse,
  },
  {
    name: 'legacy image with other systemInfo',
    status: statusWithModes(undefined, image),
    packageMode: false,
    feature: reportedTrue,
  },
  {
    name: 'legacy package with other systemInfo',
    status: statusWithModes(undefined, packageMode),
    packageMode: true,
    feature: reportedFalse,
  },
  { name: 'current image only', status: statusWithModes(image), packageMode: false, feature: reportedTrue },
  { name: 'current package only', status: statusWithModes(packageMode), packageMode: true, feature: reportedFalse },
  {
    name: 'current image overrides legacy package',
    status: statusWithModes(image, packageMode),
    packageMode: false,
    feature: reportedTrue,
  },
  {
    name: 'current package overrides legacy image',
    status: statusWithModes(packageMode, image),
    packageMode: true,
    feature: reportedFalse,
  },
  { name: 'both agree', status: statusWithModes(image, image), packageMode: false, feature: reportedTrue },
  { name: 'missing status', status: undefined, packageMode: false, feature: undefined },
  { name: 'missing sections', status: {} as DeviceStatus, packageMode: false, feature: undefined },
  { name: 'neither field reports a mode', status: statusWithModes(), packageMode: false, feature: undefined },
];

describe('reported device OS mode', () => {
  it.each(cases)('interprets the OS feature: $name', ({ status, feature }) => {
    expect(getOsModeFeature(status)).toBe(feature);
  });

  it.each(cases)('checks image-mode catalog compatibility: $name', ({ status, feature }) => {
    expect(deviceMeetsFeatureRequirements([{ fieldId: 'osMode', values: [reportedTrue] }], status)).toBe(feature);
  });
});
