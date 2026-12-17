import type { AdminUser, AdminUserDetail } from '../domain/types';

export function anAdminUser(patch: Partial<AdminUser> = {}): AdminUser {
  return {
    id: 'user-2',
    name: 'Olena Recruiter',
    email: 'olena@example.com',
    isAdmin: false,
    disabledAt: null,
    disabledReason: null,
    createdAt: '2026-11-01T10:00:00Z',
    lastSignInAt: '2026-12-16T09:30:00Z',
    activeSessions: 1,
    campaigns: 3,
    activeCampaigns: 2,
    candidates: 41,
    messagesSentLastWeek: 17,
    linkedInStatus: 'Connected',
    calendlyStatus: null,
    ...patch,
  };
}

export function anAdminUserDetail(patch: Partial<AdminUser> = {}): AdminUserDetail {
  return {
    user: anAdminUser(patch),
    connections: [
      {
        id: 'connection-1',
        provider: 'LinkedIn',
        externalId: 'account-1',
        name: 'Olena LinkedIn',
        status: 'Connected',
        lastError: null,
        createdAt: '2026-11-01T10:00:00Z',
      },
    ],
    campaigns: [
      {
        id: 'campaign-1',
        name: 'Backend team',
        jobTitle: '.NET developer',
        status: 'Active',
        createdAt: '2026-11-02T10:00:00Z',
        candidates: 41,
        messagesSent: 17,
        interviews: 2,
      },
    ],
    activity: [],
    actions: [],
  };
}
