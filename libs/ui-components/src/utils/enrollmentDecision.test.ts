import { describe, expect, it } from 'vitest';
import { type EnrollmentRequest } from '@flightctl/types';

import { getRejectionDecision } from './enrollmentDecision';

const er = { metadata: { name: 'er-1', resourceVersion: '12' } } as unknown as EnrollmentRequest;

describe('getRejectionDecision', () => {
  it('rejects the observed version of the request, leaving the reason to the server default', () => {
    expect(getRejectionDecision(er)).toEqual({ approved: false, resourceVersion: '12' });
  });
});
