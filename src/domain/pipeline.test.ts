import { describe, expect, it } from 'vitest';
import {
  contactEligible,
  exclusionEligible,
  invitationEligible,
  needsAttention,
  safeProfileUrl,
} from './pipeline';
import { anEnrollment } from '../test/fixtures';
import type { Campaign, Enrollment } from './types';

const screened = anEnrollment({ status: 'Screened', fitScore: 0.9, assessment: '' });
const interested = { ...screened, status: 'Interested' } as Enrollment;
const autoApproving = { autoApproveCandidates: true } as Campaign;

describe('contactEligible', () => {
  it.each([
    ['a screened candidate', screened, true],
    ['an unscreened candidate', { ...screened, status: 'Found' }, false],
    ['an excluded candidate', { ...screened, approvalStatus: 'Excluded' }, false],
    ['an already contacted candidate', { ...screened, hasSentInitialMessage: true }, false],
  ] as [string, Enrollment, boolean][])('allows first contact for %s: %s', (_, row, expected) => {
    // Act
    const eligible = contactEligible(row);

    // Assert
    expect(eligible).toBe(expected);
  });
});

describe('exclusionEligible', () => {
  it.each([
    ['a screened candidate', screened, true],
    ['an unscreened candidate', { ...screened, status: 'Found' }, true],
    [
      'a candidate with started outreach',
      { ...screened, outreachStartedAt: new Date().toISOString() },
      false,
    ],
  ] as [string, Enrollment, boolean][])('allows excluding %s: %s', (_, row, expected) => {
    // Act
    const eligible = exclusionEligible(row);

    // Assert
    expect(eligible).toBe(expected);
  });
});

describe('invitationEligible', () => {
  it.each([
    ['an interested candidate without first contact', interested, false],
    ['an interested contacted candidate', { ...interested, hasSentInitialMessage: true }, true],
    [
      'an already invited candidate',
      { ...interested, hasSentInitialMessage: true, hasSentInvitation: true },
      false,
    ],
  ] as [string, Enrollment, boolean][])('allows inviting %s: %s', (_, row, expected) => {
    // Act
    const eligible = invitationEligible(row);

    // Assert
    expect(eligible).toBe(expected);
  });
});

describe('needsAttention', () => {
  it.each([
    ['a pending screened candidate', screened, undefined, true],
    ['an automatically approved candidate', screened, autoApproving, false],
    ['a candidate needing review', { ...screened, status: 'NeedsReview' }, autoApproving, true],
  ] as [string, Enrollment, Campaign | undefined, boolean][])(
    'queues %s: %s',
    (_, row, campaign, expected) => {
      // Act
      const attention = needsAttention(row, campaign);

      // Assert
      expect(attention).toBe(expected);
    },
  );
});

describe('safeProfileUrl', () => {
  it.each([
    ['javascript:alert(1)', undefined],
    ['https://user:pass@example.com', undefined],
    ['https://www.linkedin.com/in/example', 'https://www.linkedin.com/in/example'],
  ])('maps %s to %s', (url, expected) => {
    // Act
    const safe = safeProfileUrl(url);

    // Assert
    expect(safe).toBe(expected);
  });
});
