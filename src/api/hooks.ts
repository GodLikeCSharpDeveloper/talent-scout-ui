import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApp } from '../app/context';
import { readAll } from './client';
import type {
  AuditEvent,
  Campaign,
  Candidate,
  Enrollment,
  Integration,
  Interview,
  Message,
  SearchBatch,
  LinkedInConversation,
  LinkedInContactState,
  Connections,
  SignedInAccount,
} from '../domain/types';
export function useSignedInAccount() {
  const { api, settings } = useApp();
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => api<SignedInAccount>('/api/auth/me'),
    enabled: settings.mode === 'live' && !!settings.sessionToken,
    refetchInterval: (query) => (query.state.data?.linkedInConnected === false ? 5_000 : 60_000),
  });
}
export function useConnections() {
  const { api, settings } = useApp();
  return useQuery({
    queryKey: ['connections'],
    queryFn: async () => {
      const data = await api<Connections>('/api/connections');
      if (!Array.isArray(data?.connections))
        throw new ApiError('Invalid connected accounts response. Update the server.');
      return data;
    },
    enabled: settings.mode === 'live' && !!(settings.sessionToken || settings.apiKey),
    refetchInterval: 15_000,
  });
}
import { ApiError } from './client';
export function useLinkedInConversation(id: string, enabled: boolean) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['linkedin-conversation', id],
    enabled,
    queryFn: async () => {
      try {
        return await api<LinkedInConversation>(`/api/enrollments/${id}/linkedin/conversation`);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
  });
}
export function useLinkedInContact(id: string, enabled = true) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['linkedin-contact', id],
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
    refetchInterval: (query) => (query.state.data?.invitationPending ? 60_000 : false),
    queryFn: () => api<LinkedInContactState>(`/api/enrollments/${id}/linkedin/contact-status`),
  });
}
export function useCampaigns() {
  const { api } = useApp();
  return useQuery({
    queryKey: ['campaigns'],
    queryFn: () => readAll<Campaign>(api, '/api/campaigns'),
  });
}
export function useCampaign(id?: string) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['campaign', id],
    queryFn: () => api<Campaign>(`/api/campaigns/${id}`),
    enabled: !!id,
  });
}
export function useEnrollments(id?: string) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['enrollments', id],
    queryFn: () => readAll<Enrollment>(api, `/api/campaigns/${id}/candidates`),
    enabled: !!id,
  });
}
export function useEvents(id?: string) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['events', id],
    queryFn: () => api<AuditEvent[]>(`/api/campaigns/${id}/events?pageSize=20`),
    enabled: !!id,
  });
}
export function useBatches(id?: string) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['batches', id],
    queryFn: () => api<SearchBatch[]>(`/api/campaigns/${id}/search-batches?pageSize=20`),
    enabled: !!id,
  });
}
export function useProfile(id: string) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['profile', id],
    queryFn: () => api<Candidate>(`/api/candidates/${id}`),
  });
}
export function useEnrollmentStatus(id: string) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['enrollment', id],
    queryFn: () => api<Partial<Enrollment>>(`/api/enrollments/${id}`),
  });
}
export function useMessages(id: string) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['messages', id],
    queryFn: () => readAll<Message>(api, `/api/enrollments/${id}/messages`),
  });
}
export function useInterviews(id?: string) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['interviews', id],
    queryFn: () => readAll<Interview>(api, `/api/interviews${id ? `?campaignId=${id}` : ''}`),
  });
}
export function useIntegration() {
  const { api } = useApp();
  return useQuery({
    queryKey: ['integration'],
    queryFn: () => api<Integration>('/api/integrations/linkedin'),
    refetchInterval: (query) => (query.state.data?.accountRestriction ? 30_000 : false),
  });
}
export function useCommand<T = unknown>(
  success: string | ((data: T) => string) = 'Изменения сохранены',
) {
  const { api, notify } = useApp();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      path,
      method = 'POST',
      body,
    }: {
      path: string;
      method?: 'POST' | 'PUT';
      body?: unknown;
    }) => api<T>(path, method, body),
    onSuccess: (data) => {
      void client.invalidateQueries();
      notify(typeof success === 'function' ? success(data) : success);
    },
    onError: (error: Error) => {
      void client.invalidateQueries();
      notify(error.message, 'error');
    },
  });
}
