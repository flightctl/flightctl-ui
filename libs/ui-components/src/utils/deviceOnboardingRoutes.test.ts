import { describe, expect, it } from 'vitest';

import { getDeviceOnboardingTabFromPath, isDeviceOnboardingDetailsPath } from './deviceOnboardingRoutes';

describe('getDeviceOnboardingTabFromPath', () => {
  it('maps paths to tabs', () => {
    expect(getDeviceOnboardingTabFromPath('/devicemanagement/approvalpolicies')).toBe('policies');
    expect(getDeviceOnboardingTabFromPath('/devicemanagement/approvalpolicies/p1')).toBe('policies');
    expect(getDeviceOnboardingTabFromPath('/devicemanagement/certificates/c1')).toBe('certificates');
    expect(getDeviceOnboardingTabFromPath('/devicemanagement/enrollmentrequests')).toBe('requests');
  });
});

describe('isDeviceOnboardingDetailsPath', () => {
  it('detects certificate and approval policy details pages', () => {
    expect(isDeviceOnboardingDetailsPath('/devicemanagement/certificates/foo')).toBe(true);
    expect(isDeviceOnboardingDetailsPath('/devicemanagement/approvalpolicies/foo/')).toBe(true);
    expect(isDeviceOnboardingDetailsPath('/edge/certificates/foo')).toBe(true);
    expect(isDeviceOnboardingDetailsPath('/devicemanagement/enrollmentrequests/abc')).toBe(true);
    expect(isDeviceOnboardingDetailsPath('/devicemanagement/enrollmentrequests/foo')).toBe(true);
    expect(isDeviceOnboardingDetailsPath('/edge/enrollmentrequests/foo')).toBe(true);
    expect(isDeviceOnboardingDetailsPath('/edge/enroll/foo')).toBe(true);
  });

  it('does not match list pages', () => {
    expect(isDeviceOnboardingDetailsPath('/devicemanagement/certificates')).toBe(false);
    expect(isDeviceOnboardingDetailsPath('/devicemanagement/certificates/')).toBe(false);
    expect(isDeviceOnboardingDetailsPath('/devicemanagement/approvalpolicies')).toBe(false);
    expect(isDeviceOnboardingDetailsPath('/devicemanagement/enrollmentrequests')).toBe(false);
    expect(isDeviceOnboardingDetailsPath('/edge/enrollmentrequests')).toBe(false);
    expect(isDeviceOnboardingDetailsPath('/edge/enroll')).toBe(false);
  });

  it('detects the standalone enroll route, which has no prefix', () => {
    expect(isDeviceOnboardingDetailsPath('/enroll/foo')).toBe(true);
  });

  it('does not match paths of other pages that end like a details path', () => {
    expect(isDeviceOnboardingDetailsPath('/devices/x/certificates/y')).toBe(false);
    expect(isDeviceOnboardingDetailsPath('/fleets/enrollmentrequests/foo')).toBe(false);
    expect(isDeviceOnboardingDetailsPath('/other/edge/certificates/foo')).toBe(false);
  });
});
