import { useEffect, useState } from 'react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';

type SearchResult = { term: string; posts: RecordModel[]; requirements: RecordModel[]; students: RecordModel[]; error: boolean };

/** Setiap pencarian berdiri sendiri: kalau satu gagal, hasil lain tetap tampil. */
const safe = <T,>(promise: Promise<T>): Promise<T | null> => promise.catch(() => null);

/** Search is performed against PocketBase, with its access rules and escaped filter parameters. */
export function useCampusSearch(query: string, scope: 'global' | 'community', includeStudents = false, includePosts = true) {
  const term = query.trim();
  const [result, setResult] = useState<SearchResult | null>(null);
  useEffect(() => {
    if (!term) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const posts = !includePosts ? Promise.resolve(null) : safe(pb.collection('posts').getList(1, 8, { filter: pb.filter('title ~ {:q} || body ~ {:q} || author_name ~ {:q} || event_location ~ {:q}', { q: term }), sort: '-created', requestKey: null }));
      const requirements = scope === 'global' ? safe(pb.collection('requirements').getList(1, 6, { filter: pb.filter('title ~ {:q} || description ~ {:q} || category ~ {:q}', { q: term }), sort: 'order', requestKey: null })) : Promise.resolve(null);
      // Admin melihat semua mahasiswa; dosen otomatis hanya bimbingannya (dibatasi aturan akses server).
      const studentsByName = includeStudents ? safe(pb.collection('users').getList(1, 6, { filter: pb.filter("role = 'mahasiswa' && (name ~ {:q} || nim ~ {:q})", { q: term }), requestKey: null })) : Promise.resolve(null);
      const studentsByEmail = includeStudents ? safe(pb.collection('users').getList(1, 6, { filter: pb.filter("role = 'mahasiswa' && email ~ {:q}", { q: term }), requestKey: null })) : Promise.resolve(null);
      void Promise.all([posts, requirements, studentsByName, studentsByEmail]).then(([postList, requirementList, byName, byEmail]) => {
        if (cancelled) return;
        const found = [...(byName?.items || []), ...(byEmail?.items || [])];
        // Error hanya jika pencarian utama (postingan) dan semua pencarian lain gagal.
        const allFailed = (!includePosts || !postList) && (scope === 'community' || !requirementList) && (!includeStudents || (!byName && !byEmail));
        setResult({
          term,
          posts: postList?.items || [],
          requirements: requirementList?.items || [],
          students: found.filter((item, index) => found.findIndex(candidate => candidate.id === item.id) === index),
          error: allFailed,
        });
      });
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [term, scope, includeStudents, includePosts]);
  const current = term && result?.term === term ? result : null;
  return { posts: current?.posts || [], requirements: current?.requirements || [], students: current?.students || [], loading: Boolean(term && !current), error: Boolean(current?.error) };
}