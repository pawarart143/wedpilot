'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { LayoutDashboard, Heart, ListChecks, Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/weddings', label: 'Weddings', icon: Heart },
  { href: '/templates', label: 'Checklist templates', icon: ListChecks },
];

export function Sidebar({ orgName, userName, role, signOut }: { orgName: string; userName: string; role: string; signOut: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="fixed left-3 top-3 z-40 rounded-xl bg-white p-2 shadow md:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
      {open && <div className="fixed inset-0 z-40 bg-black/30 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-60 flex-col bg-ink p-3 text-white transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex items-center justify-between px-3 py-2">
          <span className="text-xl font-extrabold">WedPilot</span>
          <button className="md:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <div className="truncate px-3 pb-4 text-xs text-white/60">{orgName}</div>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/80 hover:bg-white/5', path.startsWith(href) && 'bg-primary text-white')}>
              <Icon size={18} />{label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-white/10 px-3 pt-3 text-sm">
          <div className="font-semibold">{userName}</div>
          <div className="text-xs text-white/60">{role}</div>
          <form action={signOut}><button className="mt-2 text-xs text-white/70 underline">Sign out</button></form>
        </div>
      </aside>
    </>
  );
}
