import type { Campaign, Connections, Enrollment, IntegrationConnection } from '../domain/types';

export const anEnrollment = (patch: Partial<Enrollment> = {}): Enrollment => ({
  id: 'e1',
  candidateId: 'p1',
  name: 'Test Person',
  status: 'Found',
  fitScore: null,
  assessment: null,
  hasSentInitialMessage: false,
  hasSentInvitation: false,
  approvalStatus: 'Pending',
  invitationApprovalStatus: 'Pending',
  ...patch,
});

export const aCampaign = (patch: Partial<Campaign> = {}): Campaign => ({
  id: 'c1',
  name: 'Backend',
  jobTitle: 'Developer',
  description: 'Backend role',
  requirements: 'C#',
  systemPrompt: '',
  searchQuery: 'C#',
  location: 'Europe',
  recruiter: 'Recruiter',
  interviewUrl: '',
  minimumFitScore: 0.4,
  autoApproveCandidates: false,
  autoApproveInterviewInvitations: false,
  aiDialogueEnabled: false,
  aiDialogueReplyLimit: 10,
  status: 'Active',
  createdAt: '2026-11-26T10:00:00Z',
  ...patch,
});

export const aConnection = (patch: Partial<IntegrationConnection> = {}): IntegrationConnection => ({
  id: 'sender-id',
  provider: 'LinkedIn',
  externalId: 'provider-id',
  name: 'Recruiter',
  status: 'Connected',
  ...patch,
});

export const connectionsOf = (...connections: IntegrationConnection[]): Connections => ({
  linkedInAvailable: true,
  calendlyAvailable: true,
  connections,
});

export const pageOf = (items: Enrollment[], pageSize = 8) => ({
  items,
  total: items.length,
  page: 1,
  pageSize,
});
