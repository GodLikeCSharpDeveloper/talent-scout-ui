import type { Campaign, CandidateStatus, Enrollment } from './types';
import { currentLocale } from '../i18n';

export const statusLabels: Record<string, string> = {
  Draft: 'Черновик',
  Active: 'Активна',
  Paused: 'На паузе',
  Stopped: 'Остановлена',
  Found: 'Найден',
  Screened: 'Оценён AI',
  Rejected: 'Не подходит',
  FirstMessageSent: 'Первый контакт',
  AwaitingReply: 'Ждём ответ',
  Interested: 'Заинтересован',
  NotInterested: 'Не заинтересован',
  NeedsReview: 'Нужна проверка',
  InterviewInvitationSent: 'Interview link sent',
  InterviewBooked: 'Interview booked',
  Pending: 'Ожидает',
  Approved: 'Подтверждено',
  Excluded: 'Исключён',
  Automatic: 'Auto-approved',
  Started: 'Started',
  Sent: 'Отправлено',
  Received: 'Получено',
  Sending: 'Отправляется',
  Unknown: 'Результат неизвестен',
  Cancelled: 'Отменено',
};
export const contactEligible = (e: Enrollment) =>
  e.status === 'Screened' && !e.hasSentInitialMessage && e.approvalStatus !== 'Excluded';
export const reassessmentEligible = (e: Enrollment) =>
  ['Found', 'Screened', 'Rejected'].includes(e.status) &&
  !e.hasSentInitialMessage &&
  !e.hasSentInvitation &&
  !e.outreachStartedAt &&
  e.approvalStatus !== 'Excluded';
export const exclusionEligible = (e: Enrollment) =>
  !e.outreachStartedAt &&
  !e.hasSentInitialMessage &&
  ['Found', 'Screened', 'Rejected'].includes(e.status) &&
  e.approvalStatus !== 'Excluded';
export const invitationEligible = (e: Enrollment) =>
  e.status === 'Interested' &&
  e.hasSentInitialMessage &&
  !e.hasSentInvitation &&
  e.approvalStatus !== 'Excluded';
export const needsAttention = (e: Enrollment, campaign?: Campaign) =>
  e.status === 'NeedsReview' ||
  (contactEligible(e) && e.approvalStatus === 'Pending' && !campaign?.autoApproveCandidates) ||
  (invitationEligible(e) &&
    e.invitationApprovalStatus === 'Pending' &&
    !campaign?.autoApproveInterviewInvitations);
export const stages: { label: string; statuses: CandidateStatus[] }[] = [
  { label: 'Найдены', statuses: ['Found'] },
  { label: 'Оценены AI', statuses: ['Screened'] },
  { label: 'Первый контакт', statuses: ['FirstMessageSent', 'AwaitingReply'] },
  { label: 'Заинтересованы', statuses: ['Interested', 'NeedsReview'] },
  { label: 'Приглашены', statuses: ['InterviewInvitationSent'] },
  { label: 'Интервью', statuses: ['InterviewBooked'] },
];
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
}
export function safeProfileUrl(raw: string) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : undefined;
  } catch {
    return undefined;
  }
}
export function formatDate(value: string, time = false) {
  return new Intl.DateTimeFormat(currentLocale(), {
    day: 'numeric',
    month: 'short',
    ...(time ? ({ hour: '2-digit', minute: '2-digit' } as const) : {}),
  }).format(new Date(value));
}
export function screeningSummary(enrollment: Enrollment, campaign: Campaign) {
  const scorePass =
    enrollment.fitScore === null ? null : enrollment.fitScore >= campaign.minimumFitScore;
  const mandatory =
    enrollment.status === 'Rejected'
      ? 'unknown'
      : enrollment.fitScore !== null && enrollment.status !== 'Found'
        ? 'confirmed'
        : 'unknown';
  return { scorePass, mandatory } as const;
}
export function searchStopLabel(reason: string) {
  return (
    (
      {
        TargetReached: 'Search target reached',
        RequestedCountReached: 'Search target reached',
        ResultsExhausted: 'No more search results',
        NoMoreResults: 'No more search results',
        ScanLimitReached: 'Scan limit reached',
        PageLimitReached: 'Page limit reached',
        RepeatedCursor: 'Repeated cursor',
      } as Record<string, string>
    )[reason] ?? reason
  );
}
