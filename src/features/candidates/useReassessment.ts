import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApp } from '../../app/context';
import { ApiError } from '../../api/client';
import { t } from '../../i18n';
import type { Enrollment } from '../../domain/types';

export function useReassessment() {
  const { api, notify } = useApp();
  const client = useQueryClient();
  const cancelled = useRef(false);
  const mounted = useRef(true);
  const [progress, setProgress] = useState({ processed: 0, total: 0 });
  const [errors, setErrors] = useState<{ name: string; message: string }[]>([]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelled.current = true;
    };
  }, []);
  const mutation = useMutation({
    mutationFn: async (rows: Enrollment[]) => {
      cancelled.current = false;
      setErrors([]);
      setProgress({ processed: 0, total: rows.length });
      let completed = 0,
        failed = 0;
      for (const row of rows) {
        if (cancelled.current) break;
        try {
          await api(`/api/enrollments/${row.id}/rescreen-profile`, 'POST');
          completed++;
        } catch (error) {
          failed++;
          if (mounted.current)
            setErrors((current) => [
              ...current,
              {
                name: row.name,
                message: error instanceof Error ? error.message : 'Request failed.',
              },
            ]);
          // Do not keep spending tokens after a connection, auth or provider failure.
          if (
            !(error instanceof ApiError) ||
            !error.status ||
            [401, 403, 429, 502, 503].includes(error.status)
          )
            cancelled.current = true;
        }
        await client.invalidateQueries({
          predicate: (query) =>
            ['enrollments', 'candidate-page', 'events', 'campaigns'].includes(
              String(query.queryKey[0]),
            ),
        });
        if (mounted.current) setProgress({ processed: completed + failed, total: rows.length });
      }
      return { completed, failed, total: rows.length };
    },
    onSuccess: (result) => {
      if (mounted.current)
        notify(
          t('Reassessed {{completed}} of {{total}}. Failed: {{failed}}.', result),
          result.failed ? 'error' : 'success',
        );
    },
  });
  return {
    ...mutation,
    progress,
    errors,
    cancel: () => {
      cancelled.current = true;
    },
  };
}
