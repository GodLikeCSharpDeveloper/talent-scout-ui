import { useQuery } from '@tanstack/react-query';
import { useApp } from '../app/context';
import type { Enrollment } from '../domain/types';

export type CandidateSortField = 'Name' | 'FitScore' | 'Status' | 'FirstContact' | 'LinkedInStatus';
export interface CandidatePageOptions {
  page: number;
  pageSize: number;
  search: string;
  filter: string;
  sortBy: CandidateSortField;
  descending: boolean;
}
export interface CandidatePage {
  items: Enrollment[];
  total: number;
  page: number;
  pageSize: number;
}
export const candidatePageDefaults: CandidatePageOptions = {
  page: 1,
  pageSize: 8,
  search: '',
  filter: 'All',
  sortBy: 'FitScore',
  descending: true,
};
export const candidatePageKey = (id: string | undefined, options: CandidatePageOptions) =>
  ['candidate-page', id, options] as const;

export function useCandidatePage(id: string | undefined, options = candidatePageDefaults) {
  const { api } = useApp();
  return useQuery({
    queryKey: candidatePageKey(id, options),
    enabled: !!id,
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(options.page),
        pageSize: String(options.pageSize),
        sortBy: options.sortBy,
        descending: String(options.descending),
      });
      if (options.search.trim()) params.set('search', options.search.trim());
      if (options.filter === 'attention') params.set('needsDecision', 'true');
      else if (options.filter !== 'All') params.set('status', options.filter);
      return api<CandidatePage>(`/api/campaigns/${id}/candidates/page?${params}`);
    },
  });
}
