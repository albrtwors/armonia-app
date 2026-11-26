'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { AudioLines, BookOpen, Music2, UserRound } from 'lucide-react';
import { API_BASE } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { User } from '@/lib/types';

const tabs = [
  { href: '/songs', label: 'Canciones', icon: Music2 },
  { href: '/songbooks', label: 'Cancioneros', icon: BookOpen },
  { href: '/harmonizer', label: 'Armonizador', icon: AudioLines },
  { href: '/user', label: 'Usuario', icon: UserRound },
];

function UserAvatar({ user, active }: { user: User; active: boolean }) {
  const [failed, setFailed] = useState(false);
  const initial = user.name.trim().charAt(0).toUpperCase() || 'U';
  return (
    <span
      className={`flex h-6 w-6 items-center justify-center overflow-hidden rounded-full border text-[10px] font-semibold ${
        active ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-panel text-muted'
      }`}
    >
      {failed ? (
        initial
      ) : (
        <Image
          src={`${API_BASE}/users/${user.id}/avatar`}
          alt=""
          width={24}
          height={24}
          unoptimized
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

export default function BottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const hidden = ['/login', '/register', '/forgot'].some((route) => pathname.startsWith(route));

  if (hidden) return null;

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t border-line bg-surface/95 backdrop-blur-lg"
    >
      <ul className="grid grid-cols-4 gap-1 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          const isUser = href === '/user';
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-medium transition ${
                  active ? 'text-accent' : 'text-muted hover:text-ink'
                }`}
              >
                {isUser && user ? (
                  <UserAvatar user={user} active={active} />
                ) : (
                  <Icon size={20} strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
                )}
                <span className="max-w-full truncate">
                  {isUser && user ? user.name.split(' ')[0] || 'Usuario' : label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
