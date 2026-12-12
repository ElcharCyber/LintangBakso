'use client';

import { ArrowLeft, Menu } from 'lucide-react';
import Link from 'next/link';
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
  const displayName = user?.name?.trim() || 'Admin/Kasir';
  const displayRole =
    user?.role === 'kitchen_staff' ? 'Staff Dapur' : 'Owner';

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
            <ArrowLeft size={20} strokeWidth={1.8} />
          ) : (
            <Menu size={20} strokeWidth={1.8} />
          )}
        </button>

        <div className="header-heading">
          <h1 className="header-title">{title}</h1>
          <p className="header-description">{description}</p>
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
