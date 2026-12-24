export type CampaignStatus = 'Draft' | 'Active' | 'Paused' | 'Stopped';
export type CandidateStatus =
  | 'Found'
  | 'Screened'
  | 'Rejected'
  | 'FirstMessageSent'
  | 'AwaitingReply'
  | 'Interested'
  | 'NotInterested'
  | 'NeedsReview'
  | 'InterviewInvitationSent'
  | 'InterviewBooked';
export interface Campaign {
  id: string;
  name: string;
  jobTitle: string;
  description: string;
  requirements: string;
  systemPrompt: string;
  searchQuery: string;
  location: string;
  locationId?: string | null;
  recruiter: string;
  interviewUrl: string;
  linkedInConnectionId?: string | null;
  calendlyConnectionId?: string | null;
  minimumFitScore: number;
  autoApproveCandidates: boolean;
  autoApproveInterviewInvitations: boolean;
  aiDialogueEnabled: boolean;
  aiDialogueReplyLimit: number;
  status: CampaignStatus;
  createdAt: string;
}
export type CreateCampaign = Omit<Campaign, 'id' | 'status' | 'createdAt'>;
export type LinkedInOutreachStatus =
  | 'NotStarted'
  | 'Sending'
  | 'Pending'
  | 'Connected'
  | 'Conversation'
  | 'InterviewLinkSent'
  | 'InterviewBooked'
  | 'Withdrawn'
  | 'Declined'
  | 'Inactive'
  | 'Failed';
export interface Enrollment {
  interviewStartsAt?: string | null;
  interviewEndsAt?: string | null;
  linkedInStatus?: LinkedInOutreachStatus;
  id: string;
  candidateId: string;
  name: string;
  status: CandidateStatus;
  fitScore: number | null;
  assessment: string | null;
  hasSentInitialMessage: boolean;
  hasSentInvitation: boolean;
  approvalStatus: 'Pending' | 'Approved' | 'Excluded' | 'Automatic';
  invitationApprovalStatus: 'Pending' | 'Approved' | 'Rejected' | 'Automatic';
  outreachStartedAt?: string | null;
  nextContactAt?: string | null;
  lastFailedAttemptAt?: string | null;
  profileUrl?: string | null;
  providerChatId?: string | null;
  connectionRequestDelivery?: string | null;
  connectionState?:
    | 'Unknown'
    | 'NotConnected'
    | 'Pending'
    | 'Connected'
    | 'Inactive'
    | 'Declined'
    | 'Withdrawn'
    | 'ActionRequired'
    | null;
  lastSynchronizedAt?: string | null;
  synchronizationError?: string | null;
  retryRequiresConfirmation?: boolean;
}
export interface Candidate {
  id: string;
  name: string;
  headline: string;
  location: string;
  experience: string;
  profileUrl: string;
}
export interface LinkedInConversation {
  conversationUrl: string | null;
  connectionRequestDelivery: string | null;
  connectionNote?: string | null;
  connectionConfirmedAt?: string | null;
  connectionState?: string;
  lastSynchronizedAt?: string | null;
  synchronizationError?: string | null;
}
export interface LinkedInContactState {
  canMessage: boolean;
  connected: boolean;
  invitationPending: boolean;
  connectionRequestDelivery?: string | null;
}
export interface Message {
  id: string;
  enrollmentId: string;
  kind: 'Initial' | 'Invitation' | 'Reply' | 'Manual' | 'AiReply';
  isDeleted?: boolean;
  isEdited?: boolean;
  content: string;
  delivery: string;
  analysis: string | null;
  confidence: number | null;
  createdAt: string;
}
export interface Interview {
  id: string;
  enrollmentId: string;
  provider: string;
  startsAt: string;
  endsAt: string;
  cancelledAt?: string | null;
}
export interface AuditEvent {
  id: string;
  action: string;
  details: string;
  occurredAt: string;
  enrollmentId: string | null;
}
export interface SearchResult {
  addedCount: number;
  skippedCount: number;
  scannedCount: number;
  nextCursor: string | null;
  stopReason: string;
}
export interface SearchBatch {
  id: string;
  addedCount: number;
  scannedCount: number;
  status: string;
  stopReason: string | null;
  nextCursor: string | null;
  createdAt: string;
}
export interface Integration {
  accountRestriction?: {
    scope: 'Invitations' | 'Messages' | 'Requests' | 'Account';
    code: string;
    reason: string;
    retryAt: string | null;
  } | null;
  configured: boolean;
  provider: string;
  accountId: string | null;
  webhookUrlConfigured: boolean;
}
export interface IntegrationConnection {
  id: string;
  provider: 'LinkedIn' | 'Calendly';
  externalId: string;
  name: string;
  status: 'Connected' | 'Disconnected' | 'NeedsReconnect' | 'WebhookError';
  schedulingUrl?: string | null;
  lastError?: string | null;
  restriction?: Integration['accountRestriction'];
}
export interface Connections {
  linkedInAvailable: boolean;
  calendlyAvailable: boolean;
  connections: IntegrationConnection[];
}
export interface SignedInAccount {
  id: string;
  name: string;
  email?: string | null;
  linkedInConnected?: boolean;
  linkedInConnectionRequired?: boolean;
  isAdmin?: boolean;
}
export interface AdminUser {
  id: string;
  name: string;
  email: string | null;
  isAdmin: boolean;
  disabledAt: string | null;
  disabledReason: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  activeSessions: number;
  campaigns: number;
  activeCampaigns: number;
  candidates: number;
  messagesSentLastWeek: number;
  linkedInStatus: IntegrationConnection['status'] | null;
  calendlyStatus: IntegrationConnection['status'] | null;
}
export interface AdminConnection {
  id: string;
  provider: IntegrationConnection['provider'];
  externalId: string;
  name: string;
  status: IntegrationConnection['status'];
  lastError: string | null;
  createdAt: string;
}
export interface AdminCampaign {
  id: string;
  name: string;
  jobTitle: string;
  status: Campaign['status'];
  createdAt: string;
  candidates: number;
  messagesSent: number;
  interviews: number;
}
export interface AdminActivity {
  campaignId: string;
  campaignName: string;
  enrollmentId: string | null;
  action: string;
  details: string;
  occurredAt: string;
}
export interface AdminAction {
  id: string;
  actorId: string;
  actorName: string;
  targetUserId: string;
  targetName: string;
  action: string;
  details: string;
  occurredAt: string;
}
export interface AdminUserDetail {
  user: AdminUser;
  connections: AdminConnection[];
  campaigns: AdminCampaign[];
  activity: AdminActivity[];
  actions: AdminAction[];
}
export interface Settings {
  sessionToken?: string;
  user?: { id: string; name: string; email?: string | null; isAdmin?: boolean };
  baseUrl: string;
  apiKey: string;
  mode: 'demo' | 'live';
}
export interface ApiRequest {
  path: string;
  method?: 'GET' | 'POST' | 'PUT';
  body?: unknown;
}
export type ApiReply = { ok: true; data: unknown } | { ok: false; error: string; status?: number };
