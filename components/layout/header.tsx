'use client';

import { Bell, Menu } from 'lucide-react';
import type { User } from '@/lib/types';

type HeaderProps = {
  onMenuClick: () => void;
  title?: string;
  description?: string;
  user?: User | null;
};

export default function Header({
  onMenuClick,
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
          onClick={onMenuClick}
          aria-label="Buka atau tutup sidebar"
          className="header-menu-button"
        >
          <Menu size={20} strokeWidth={1.8} />
        </button>

        <div className="header-heading">
          <h1 className="header-title">{title}</h1>
          <p className="header-description">{description}</p>
        </div>
      </div>

      <div className="header-right">
        <button
          type="button"
          aria-label="Notifikasi"
          className="header-notification-button"
        >
          <Bell size={19} strokeWidth={1.8} />
          <span className="header-notification-dot" />
        </button>

        <div className="header-user">
          <div className="header-avatar">{avatarInitial}</div>

          <div className="header-user-details">
            <p className="header-user-name">{displayName}</p>
            <p className="header-user-role">{displayRole}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
