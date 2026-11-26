import { describe, expect, it } from 'vitest';
import {
  contactEligible,
  exclusionEligible,
  invitationEligible,
  needsAttention,
  safeProfileUrl,
} from './pipeline';
import type { Campaign, Enrollment } from './types';
const row: Enrollment = {
  id: 'e1',
  candidateId: 'c1',
  name: 'Test Candidate',
  status: 'Screened',
  fitScore: 0.9,
  assessment: '',
  hasSentInitialMessage: false,
  hasSentInvitation: false,
  approvalStatus: 'Pending',
  invitationApprovalStatus: 'Pending',
};
describe('recruiter decisions', () => {
  it('allows first contact only after screening', () => {
    expect(contactEligible(row)).toBe(true);
    expect(contactEligible({ ...row, status: 'Found' })).toBe(false);
    expect(contactEligible({ ...row, approvalStatus: 'Excluded' })).toBe(false);
    expect(contactEligible({ ...row, hasSentInitialMessage: true })).toBe(false);
  });
  it('never excludes already started outreach', () => {
    expect(exclusionEligible(row)).toBe(true);
    expect(exclusionEligible({ ...row, status: 'Found' })).toBe(true);
    expect(exclusionEligible({ ...row, outreachStartedAt: new Date().toISOString() })).toBe(false);
  });
  it('requires interest and a previous first contact for invitations', () => {
    expect(invitationEligible({ ...row, status: 'Interested' })).toBe(false);
    expect(invitationEligible({ ...row, status: 'Interested', hasSentInitialMessage: true })).toBe(
      true,
    );
    expect(
      invitationEligible({
        ...row,
        status: 'Interested',
        hasSentInitialMessage: true,
        hasSentInvitation: true,
      }),
    ).toBe(false);
  });
  it('omits automated approval steps from attention queue', () => {
    expect(needsAttention(row)).toBe(true);
    expect(needsAttention(row, { autoApproveCandidates: true } as Campaign)).toBe(false);
    expect(
      needsAttention({ ...row, status: 'NeedsReview' }, {
        autoApproveCandidates: true,
      } as Campaign),
    ).toBe(true);
  });
  it('rejects executable profile links', () => {
    expect(safeProfileUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeProfileUrl('https://user:pass@example.com')).toBeUndefined();
    expect(safeProfileUrl('https://www.linkedin.com/in/example')).toBe(
      'https://www.linkedin.com/in/example',
    );
  });
});
