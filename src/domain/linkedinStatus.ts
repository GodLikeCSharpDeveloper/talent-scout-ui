import type { Enrollment, LinkedInOutreachStatus } from './types';

export const linkedInStatusOrder: LinkedInOutreachStatus[] = [
  'NotStarted',
  'Sending',
  'Pending',
  'Connected',
  'Conversation',
  'Withdrawn',
  'Declined',
  'Inactive',
  'Failed',
];

// Fallback for demo data and cached rows from an older API version.
export function linkedInStatus(e: Enrollment): LinkedInOutreachStatus {
  if (e.linkedInStatus) return e.linkedInStatus;
  if (
    e.synchronizationError ||
    (!['Connected', 'Withdrawn', 'Declined', 'Inactive'].includes(e.connectionState ?? '') &&
      (e.connectionState === 'ActionRequired' || e.connectionRequestDelivery === 'Unknown'))
  )
    return 'Failed';
  if (
    e.connectionState === 'Withdrawn' ||
    e.connectionState === 'Declined' ||
    e.connectionState === 'Inactive'
  )
    return e.connectionState;
  if (e.connectionRequestDelivery === 'Sending') return 'Sending';
  if (e.hasSentInitialMessage) return 'Conversation';
  if (e.connectionState === 'Connected') return 'Connected';
  if (e.connectionState === 'Pending' || e.connectionRequestDelivery === 'Sent') return 'Pending';
  return 'NotStarted';
}
