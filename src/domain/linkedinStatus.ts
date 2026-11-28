import type { Enrollment, LinkedInOutreachStatus } from './types';

export const linkedInStatusOrder: LinkedInOutreachStatus[] = [
  'NotStarted',
  'Sending',
  'Pending',
  'Connected',
  'Conversation',
  'InterviewLinkSent',
  'InterviewBooked',
  'Withdrawn',
  'Declined',
  'Inactive',
  'Failed',
];
export function linkedInStatus(e: Enrollment): LinkedInOutreachStatus {
  if (e.linkedInStatus) return e.linkedInStatus;
  if (e.status === 'InterviewBooked') return 'InterviewBooked';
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
  if (e.hasSentInvitation) return 'InterviewLinkSent';
  if (e.hasSentInitialMessage) return 'Conversation';
  if (e.connectionState === 'Connected') return 'Connected';
  if (e.connectionState === 'Pending' || e.connectionRequestDelivery === 'Sent') return 'Pending';
  return 'NotStarted';
}
