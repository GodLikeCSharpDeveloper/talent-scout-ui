import { needsAttention } from '../domain/pipeline';
import { linkedInStatus, linkedInStatusOrder } from '../domain/linkedinStatus';
import type {
  ApiRequest,
  AuditEvent,
  Campaign,
  Candidate,
  Enrollment,
  Interview,
  Message,
} from '../domain/types';

const now = new Date();
const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();
const base = {
  description:
    'Развиваем продукт для международного рынка. Ищем людей, которым интересно влиять на архитектуру и работать в небольшой сильной команде.',
  requirements:
    'Практический опыт от 4 лет, проектирование API, самостоятельность и командная работа.',
  systemPrompt:
    'Обращай внимание на практический опыт. Пиши дружелюбно и кратко. Не придумывай факты о вакансии.',
  searchQuery: 'Senior software engineer',
  location: 'Европа · удалённо',
  recruiter: 'Анна',
  interviewUrl: 'https://cal.com/',
  minimumFitScore: 0.75,
  autoApproveCandidates: true,
  autoApproveInterviewInvitations: false,
  aiDialogueEnabled: false,
  aiDialogueReplyLimit: 10,
};
export const demoCampaigns: Campaign[] = [
  {
    ...base,
    id: 'demo-backend',
    name: 'Backend recruiting',
    jobTitle: 'Senior .NET Developer',
    status: 'Active',
    createdAt: ago(72),
  },
  {
    ...base,
    id: 'demo-design',
    name: 'Product design recruiting',
    jobTitle: 'Product Designer',
    status: 'Active',
    createdAt: ago(120),
  },
  {
    ...base,
    id: 'demo-frontend',
    name: 'Frontend recruiting',
    jobTitle: 'Senior React Developer',
    status: 'Paused',
    createdAt: ago(168),
  },
  {
    ...base,
    id: 'demo-devops',
    name: 'Infrastructure recruiting',
    jobTitle: 'DevOps Engineer',
    status: 'Draft',
    createdAt: ago(24),
  },
];
const names = [
  'Александр Коваленко',
  'Мария Шевченко',
  'Дмитрий Бондарь',
  'Елена Мельник',
  'Андрей Ткаченко',
  'София Романенко',
  'Максим Кравченко',
  'Анна Литвин',
  'Владислав Мороз',
  'Ирина Савченко',
  'Никита Павленко',
  'Юлия Полещук',
];
const statuses: Enrollment['status'][] = [
  'Screened',
  'NeedsReview',
  'Interested',
  'AwaitingReply',
  'InterviewBooked',
  'Screened',
  'FirstMessageSent',
  'InterviewInvitationSent',
  'Found',
  'Screened',
  'Rejected',
  'Interested',
];
const enrollments = new Map<string, Enrollment[]>();
const profiles = new Map<string, Candidate>();
for (const campaign of demoCampaigns) {
  const rows = names
    .slice(0, campaign.id === 'demo-backend' ? 12 : 6)
    .map((name, i): Enrollment => {
      const id = `${campaign.id}-${i}`;
      profiles.set(id, {
        id,
        name,
        headline: `${campaign.jobTitle} · ${['Grammarly', 'MacPaw', 'Preply', 'Genesis'][i % 4]}`,
        location: ['Киев, Украина', 'Варшава, Польша', 'Львов, Украина'][i % 3],
        experience:
          '6 лет в разработке продуктовых решений. Проектирование сервисов, работа с данными и развитие команды. Опыт в международных командах.',
        profileUrl: '',
      });
      const status = statuses[i];
      return {
        id,
        candidateId: id,
        name,
        status,
        fitScore: status === 'Found' ? null : Math.max(0.52, 0.96 - i * 0.025),
        assessment:
          'Сильный практический опыт и релевантный стек. Есть опыт проектирования API и работы с распределёнными системами. Стоит уточнить ожидания по роли на первом интервью.',
        hasSentInitialMessage: !['Found', 'Screened', 'Rejected'].includes(status),
        hasSentInvitation: ['InterviewBooked', 'InterviewInvitationSent'].includes(status),
        approvalStatus: 'Pending',
        invitationApprovalStatus: 'Pending',
      };
    });
  enrollments.set(campaign.id, rows);
}
let events: AuditEvent[] = [
  {
    id: 'event-1',
    action: 'ProfileScreened',
    details: 'AI завершил оценку профиля Александра Коваленко. Соответствие требованиям — 96%.',
    occurredAt: ago(0.1),
    enrollmentId: 'demo-backend-0',
  },
  {
    id: 'event-2',
    action: 'ReplyAnalyzed',
    details: 'Дмитрий заинтересован в вакансии. Приглашение на интервью ожидает подтверждения.',
    occurredAt: ago(0.4),
    enrollmentId: 'demo-backend-2',
  },
  {
    id: 'event-3',
    action: 'InterviewBooked',
    details: 'Андрей забронировал время для знакомства с командой.',
    occurredAt: ago(1.2),
    enrollmentId: 'demo-backend-4',
  },
  {
    id: 'event-4',
    action: 'SearchCompleted',
    details: 'Завершена партия поиска. Новые профили добавлены в кампанию.',
    occurredAt: ago(2),
    enrollmentId: null,
  },
];
function rowsFor(path: string) {
  return enrollments.get(path.split('/')[3]) ?? [];
}
function allRows() {
  return [...enrollments.values()].flat();
}
export async function demoRequest(request: ApiRequest): Promise<unknown> {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const url = new URL(request.path, 'https://demo.local');
  const path = url.pathname;
  const method = request.method ?? 'GET';
  if (path === '/api/connections')
    return { linkedInAvailable: false, calendlyAvailable: false, connections: [] };
  if (path === '/api/integrations/linkedin/locations') {
    const query = (url.searchParams.get('query') ?? '').toLowerCase();
    return [
      { id: '102264497', name: 'Ukraine' },
      { id: '105072130', name: 'Poland' },
      { id: '101282230', name: 'Germany' },
      { id: '100293800', name: 'Kyiv, Ukraine' },
    ].filter((item) => item.name.toLowerCase().includes(query));
  }
  const body = request.body as Record<string, unknown> | undefined;
  if (method !== 'GET') {
    const enrollment = allRows().find((e) => e.id === path.split('/')[3]);
    if (enrollment && path.endsWith('/linkedin/sync')) {
      enrollment.lastSynchronizedAt = new Date().toISOString();
      return {
        connectionState: enrollment.connectionState ?? 'NotConnected',
        lastSynchronizedAt: enrollment.lastSynchronizedAt,
      };
    }
    if (enrollment && path.endsWith('/linkedin/retry')) {
      enrollment.nextContactAt = null;
      return { outcome: 'Processed' };
    }
    if (enrollment && (path.endsWith('/screen-profile') || path.endsWith('/rescreen-profile'))) {
      enrollment.status = 'Screened';
      enrollment.fitScore = 0.82;
      enrollment.assessment = 'Demo assessment: relevant experience.';
      return enrollment;
    }
    if (enrollment && path.endsWith('/send-introduction')) {
      enrollment.status = 'FirstMessageSent';
      enrollment.hasSentInitialMessage = true;
      return {};
    }
    if (enrollment && path.endsWith('/send-interview-invitation')) {
      enrollment.status = 'InterviewInvitationSent';
      enrollment.hasSentInvitation = true;
      return {};
    }
    if (enrollment && path.endsWith('/connection-request'))
      return { conversationUrl: null, connectionRequestDelivery: 'Sent' };
    if (path === '/api/campaigns') {
      const campaign = {
        ...body,
        id: crypto.randomUUID(),
        status: 'Draft',
        createdAt: new Date().toISOString(),
      } as unknown as Campaign;
      demoCampaigns.unshift(campaign);
      enrollments.set(campaign.id, []);
      return campaign;
    }
    const campaign = demoCampaigns.find((c) => c.id === path.split('/')[3]);
    if (campaign && method === 'PUT' && path === `/api/campaigns/${campaign.id}`) {
      Object.assign(campaign, body);
      return campaign;
    }
    if (campaign && /\/(status|ai-settings|approval-settings)$/.test(path)) {
      Object.assign(campaign, body);
      return campaign;
    }
    if (path.endsWith('/search'))
      return {
        addedCount: 0,
        skippedCount: 12,
        scannedCount: 12,
        nextCursor: null,
        stopReason: 'NoMoreResults',
      };
    const selected = rowsFor(path).filter((e) =>
      (body?.enrollmentIds as string[] | undefined)?.includes(e.id),
    );
    if (path.endsWith('/outreach/start'))
      selected.forEach((e) => {
        e.approvalStatus = 'Approved';
        e.outreachStartedAt = new Date().toISOString();
        if (campaign?.status === 'Draft') campaign.status = 'Active';
      });
    if (path.endsWith('/outreach/exclude'))
      selected.forEach((e) => {
        e.approvalStatus = 'Excluded';
      });
    if (path.endsWith('/interview-invitations/approve'))
      selected.forEach((e) => {
        e.invitationApprovalStatus = 'Approved';
      });
    if (path.endsWith('/interview-invitations/reject'))
      selected.forEach((e) => {
        e.invitationApprovalStatus = 'Rejected';
      });
    if (path.endsWith('/review')) {
      const e = allRows().find((e) => e.id === path.split('/')[3]);
      if (e) e.status = body?.decision === 'Interested' ? 'Interested' : 'NotInterested';
    }
    events = [
      {
        id: crypto.randomUUID(),
        action: 'RecruiterDecision',
        details: 'Решение сохранено в демонстрационном режиме.',
        occurredAt: new Date().toISOString(),
        enrollmentId: null,
      },
      ...events,
    ];
    return {};
  }
  const page = Number(url.searchParams.get('page') ?? 1),
    size = Number(url.searchParams.get('pageSize') ?? 100);
  const paginate = <T>(rows: T[]) => rows.slice((page - 1) * size, page * size);
  if (/^\/api\/enrollments\/[^/]+$/.test(path))
    return allRows().find((e) => e.id === path.split('/')[3]) ?? {};
  if (path.endsWith('/linkedin/conversation'))
    return { conversationUrl: null, connectionRequestDelivery: null };
  if (path.endsWith('/linkedin/contact-status'))
    return { canMessage: true, connected: true, invitationPending: false };
  if (path === '/api/campaigns') return paginate(demoCampaigns);
  if (path.endsWith('/candidates/page')) {
    const campaign = demoCampaigns.find((c) => c.id === path.split('/')[3]);
    const search = (url.searchParams.get('search') ?? '').toLowerCase();
    const status = url.searchParams.get('status');
    const decision = url.searchParams.get('needsDecision') === 'true';
    const sorted = rowsFor(path).filter(
      (e) =>
        e.name.toLowerCase().includes(search) &&
        (!status || e.status === status) &&
        (!decision || needsAttention(e, campaign)),
    );
    const field = url.searchParams.get('sortBy') ?? 'FitScore';
    const direction = url.searchParams.get('descending') === 'false' ? 1 : -1;
    const contact = (e: Enrollment) =>
      e.hasSentInitialMessage
        ? 3
        : e.approvalStatus === 'Excluded'
          ? 4
          : e.approvalStatus === 'Approved'
            ? 2
            : e.approvalStatus === 'Automatic'
              ? 1
              : 0;
    sorted.sort((a, b) => {
      if (field === 'FitScore' && (a.fitScore === null || b.fitScore === null))
        return a.fitScore === b.fitScore ? a.id.localeCompare(b.id) : a.fitScore === null ? 1 : -1;
      const compared =
        field === 'Name'
          ? a.name.toLowerCase().localeCompare(b.name.toLowerCase())
          : field === 'Status'
            ? a.status.localeCompare(b.status)
            : field === 'FirstContact'
              ? contact(a) - contact(b)
              : field === 'LinkedInStatus'
                ? linkedInStatusOrder.indexOf(linkedInStatus(a)) -
                  linkedInStatusOrder.indexOf(linkedInStatus(b))
                : (a.fitScore ?? 0) - (b.fitScore ?? 0);
      return direction * compared || a.id.localeCompare(b.id);
    });
    const currentPage = Math.min(page, Math.max(1, Math.ceil(sorted.length / size)));
    return {
      items: sorted.slice((currentPage - 1) * size, currentPage * size),
      total: sorted.length,
      page: currentPage,
      pageSize: size,
    };
  }
  if (path.endsWith('/candidates') && path.startsWith('/api/campaigns/'))
    return paginate(rowsFor(path));
  if (path.startsWith('/api/candidates/')) return profiles.get(path.split('/')[3]);
  if (path.endsWith('/messages')) {
    const e = allRows().find((e) => e.id === path.split('/')[3]);
    const messages: Message[] = !e?.hasSentInitialMessage
      ? []
      : [
          {
            id: 'msg-1',
            enrollmentId: e.id,
            kind: 'Initial',
            content: `Здравствуйте, ${e.name.split(' ')[0]}! Ваш опыт привлёк наше внимание. У нас открыта роль в продуктовой команде. Будет интересно обсудить детали?`,
            delivery: 'Sent',
            analysis: null,
            confidence: null,
            createdAt: ago(24),
          },
        ];
    if (e && ['Interested', 'NeedsReview', 'InterviewBooked'].includes(e.status))
      messages.push({
        id: 'msg-2',
        enrollmentId: e.id,
        kind: 'Reply',
        content: 'Здравствуйте! Звучит интересно. Расскажите подробнее о команде и задачах.',
        delivery: 'Received',
        analysis: 'Кандидат проявляет интерес и запрашивает детали.',
        confidence: 0.94,
        createdAt: ago(3),
      });
    return paginate(messages);
  }
  if (path.endsWith('/events')) return paginate(events);
  if (path.endsWith('/search-batches'))
    return [
      {
        id: 'batch-1',
        addedCount: 12,
        scannedCount: 24,
        status: 'Completed',
        stopReason: 'RequestedCountReached',
        nextCursor: null,
        createdAt: ago(2),
      },
    ];
  if (path === '/api/interviews') {
    const campaignId = url.searchParams.get('campaignId');
    const rows = campaignId ? (enrollments.get(campaignId) ?? []) : allRows();
    return paginate(
      rows
        .filter((e) => e.status === 'InterviewBooked')
        .map((e, i): Interview => ({
          id: e.id,
          enrollmentId: e.id,
          provider: 'Cal.com',
          startsAt: new Date(now.getTime() + (i + 1) * 86_400_000).toISOString(),
          endsAt: new Date(now.getTime() + (i + 1) * 86_400_000 + 1_800_000).toISOString(),
        })),
    );
  }
  if (path === '/api/integrations/linkedin')
    return {
      configured: true,
      provider: 'Unipile',
      accountId: 'demo-account',
      webhookUrlConfigured: true,
    };
  return demoCampaigns.find((c) => c.id === path.split('/')[3]);
}
