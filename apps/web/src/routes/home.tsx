import type { Route } from './+types/home';
import { seo } from '@/lib/seo';
import { Workspace } from '@/components/campus/workspace';
import { requireAuth } from '@/lib/require-auth';

export function clientLoader() { return { user: requireAuth() }; }
clientLoader.hydrate = true as const;
export function HydrateFallback() { return <div aria-label="Memuat halaman" />; }
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Campus Companion — Perjalanan menuju kelulusan',description:'Pantau roadmap kelulusan, unggah bukti, konsultasi dengan Dosen PA dan AI Advisor, serta berdiskusi bersama komunitas mahasiswa.',image:'https://images.unsplash.com/photo-1675473086331-bfd4aebb45ac?w=1344&h=768&fit=crop&q=80',jsonLd:[{'@context':'https://schema.org','@type':'WebSite',name:'Campus Companion'},{'@context':'https://schema.org','@type':'Organization',name:'Campus Companion'}]});}
export default function Home(){return <Workspace/>;}
