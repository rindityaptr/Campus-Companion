import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';

export function AccountAvatar({ user, className = 'avatar' }: { user:RecordModel | null; className?:string }) {
 const name = String(user?.name || 'Pengguna');
 const initials = name.split(' ').filter(Boolean).slice(0,2).map(word=>word[0]).join('').toUpperCase();
 const url = user?.avatar ? pb.files.getURL(user, user.avatar) : '';
 return <span className={className}>{url && <img key={url} src={url} alt="" onError={event=>{event.currentTarget.style.display='none';}}/>}<span>{initials || 'P'}</span></span>;
}
