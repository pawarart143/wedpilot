import { Sidebar } from '@/components/sidebar';
import { requireOrg } from '@/lib/session';
import { label } from '@/lib/constants';
import { signOut } from '../(auth)/actions';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { org, user, role, supabase } = await requireOrg();
  const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle();
  return (
    <div className="flex min-h-screen">
      <Sidebar orgName={org.name} userName={profile?.full_name ?? user.email ?? ''} role={label(role)} signOut={signOut} />
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 pt-16 md:p-8">{children}</main>
    </div>
  );
}
