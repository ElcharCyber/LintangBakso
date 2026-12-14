'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, Menu } from 'lucide-react';
import Link from 'next/link';
import { getCurrentSessionUser } from '@/lib/services/session.service';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@/lib/types';

type HeaderProps = {
  onMenuClick?: () => void;
  onBack?: () => void;
  title?: string;
  description?: string;
  user?: User | null;
};

export default function Header({
  onMenuClick,
  onBack,
  title = 'Ringkasan Bisnis',
  description = 'Pantau penjualan dan operasional Bakso Lintang',
  user,
}: HeaderProps) {
  const [sessionUser, setSessionUser] = useState<User | null>(null);
  const [sessionResolved, setSessionResolved] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let requestId = 0;

    const loadCurrentUser = async () => {
      const currentRequestId = ++requestId;

      try {
        const sessionUser = await getCurrentSessionUser();
        if (active && currentRequestId === requestId) {
          setSessionUser(sessionUser);
          setSessionResolved(true);
        }
      } catch (error) {
        if (active && currentRequestId === requestId) {
          console.error('[Header] Failed to load current user:', error);
        }
      }
    };

    void loadCurrentUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') {
        return;
      }

      if (!session) {
        requestId += 1;
        setSessionUser(null);
        setSessionResolved(true);
        return;
      }

      void loadCurrentUser();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const currentUser = sessionResolved ? sessionUser : user ?? null;
  const displayName =
    currentUser?.name?.trim() ||
    (currentUser?.role === 'kitchen_staff' ? 'Staf Dapur' : 'Admin/Kasir');
  const displayRole =
    currentUser?.role === 'kitchen_staff' ? 'Staff Dapur' : 'Owner';

  const avatarInitial = displayName.charAt(0).toUpperCase();

  return (
    <header className="app-header">
      <div className="header-left">
        <button
          type="button"
          onClick={onBack ?? onMenuClick}
          aria-label={
            onBack
              ? 'Kembali ke halaman sebelumnya'
              : 'Buka atau tutup sidebar'
          }
          className="header-menu-button"
        >
          {onBack ? (
            <ArrowLeft size={18} strokeWidth={2} />
          ) : (
            <Menu size={18} strokeWidth={2} />
          )}
        </button>

        <div className="header-heading">
          <h1 className="header-title">{title}</h1>
          {description && (
            <p className="header-description">{description}</p>
          )}
        </div>
      </div>

      <div className="header-right">
        <Link
          href="/profile"
          className="header-user"
          aria-label="Buka halaman profil"
        >
          <div className="header-avatar">{avatarInitial}</div>

          <div className="header-user-details">
            <p className="header-user-name">{displayName}</p>
            <p className="header-user-role">{displayRole}</p>
          </div>
        </Link>
      </div>
    </header>
  );
}
