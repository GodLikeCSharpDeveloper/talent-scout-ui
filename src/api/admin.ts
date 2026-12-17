import { useQuery } from '@tanstack/react-query';
import { useApp } from '../app/context';
import type { AdminAction, AdminUser, AdminUserDetail } from '../domain/types';

export function useAdminUsers() {
  const { api } = useApp();
  return useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => api<AdminUser[]>('/api/admin/users'),
    refetchInterval: 30_000,
  });
}

export function useAdminUser(id: string) {
  const { api } = useApp();
  return useQuery({
    queryKey: ['admin', 'users', id],
    queryFn: () => api<AdminUserDetail>(`/api/admin/users/${id}`),
    refetchInterval: 30_000,
  });
}

export function useAdminActions() {
  const { api } = useApp();
  return useQuery({
    queryKey: ['admin', 'actions'],
    queryFn: () => api<AdminAction[]>('/api/admin/actions?pageSize=100'),
  });
}
