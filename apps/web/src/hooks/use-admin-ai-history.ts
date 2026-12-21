import { useCallback, useEffect, useRef, useState } from 'react';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import type { AiLog } from '@/lib/admin-ai';

const PAGE_SIZE = 200;
type HistoryFilters = { start?: string; end?: string; user?: string };

/** Admin reads use collection rules and bounded server pages, never personal history. */
export function useAdminAiHistory(enabled: boolean, { start = '', end = '', user = 'all' }: HistoryFilters = {}) {
  const [records, setRecords] = useState<AiLog[]>([]);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState<unknown>(null);
  const [totalItems, setTotalItems] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const generation = useRef(0);
  const nextPage = useRef(1);
  const pending = useRef(false);

  const fetchPage = useCallback(async (reset: boolean) => {
    if (!reset && pending.current) return;
    const current = reset ? ++generation.current : generation.current;
    if (!enabled || pb.authStore.record?.role !== 'admin') {
      setRecords([]); setTotalItems(0); setHasMore(false); setIsLoading(false); return;
    }
    const page = reset ? 1 : nextPage.current;
    if (reset) { setRecords([]); setTotalItems(0); setHasMore(false); nextPage.current = 1; }
    pending.current = true;
    setIsLoading(true); setError(null);
    try {
      const clauses: string[] = [];
      // HTML date inputs represent WIB days; compare against UTC storage on the server.
      if (start) clauses.push(pb.filter('created >= {:start}', { start: new Date(`${start}T00:00:00+07:00`).toISOString() }));
      if (end) clauses.push(pb.filter('created < {:end}', { end: new Date(new Date(`${end}T00:00:00+07:00`).getTime() + 86400000).toISOString() }));
      if (user !== 'all') clauses.push(pb.filter('userId = {:user}', { user }));
      const result = await pb.collection<AiLog>('_integratedAiMessages').getList(page, PAGE_SIZE, {
        sort: '-created,-id',
        filter: clauses.join(' && '),
        admin_ai: 'true',
        fields: 'id,userId,role,content,created',
        requestKey: 'admin-ai-history',
      });
      if (generation.current === current) {
        setRecords(previous => {
          if (reset) return result.items;
          const ids = new Set(previous.map(item => item.id));
          return [...previous, ...result.items.filter(item => !ids.has(item.id))];
        });
        nextPage.current = page + 1;
        setTotalItems(result.totalItems);
        setHasMore(page < result.totalPages);
      }
    } catch (failure) {
      if (generation.current === current) setError(failure);
    } finally {
      if (generation.current === current) { pending.current = false; setIsLoading(false); }
    }
  }, [enabled, start, end, user]);
  const reload = useCallback(() => fetchPage(true), [fetchPage]);
  const loadMore = useCallback(() => fetchPage(false), [fetchPage]);
  useEffect(() => {
    void reload();
    return () => { generation.current += 1; pb.cancelRequest('admin-ai-history'); pending.current = false; };
  }, [reload]);
  return { records, isLoading, error, reload, loadMore, hasMore, totalItems };
}
