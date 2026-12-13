
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Boxes,
  House,
  Package,
  ShoppingBag,
  Target,
  TrendingUp,
  UserRound,
  Upload,
} from 'lucide-react';
import { getCurrentSessionUser } from '@/lib/services/session.service';
import { createClient } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/types';

type SidebarProps = {
  isOpen: boolean;
  onClose: () => void;
};

const navigation = [
  { label: 'Beranda', href: '/dashboard', icon: House },
  { label: 'Data Penjualan', href: '/sales', icon: Upload },
  { label: 'Proyeksi Demand', href: '/forecasting', icon: TrendingUp },
  { label: 'Radar Tren', href: '/trends', icon: Target },
  { label: 'Stok', href: '/inventory', icon: Boxes },
  { label: 'Smart Belanja', href: '/shopping', icon: ShoppingBag },
];

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const [role, setRole] = useState<UserRole | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let requestId = 0;

    const loadRole = async () => {
      const currentRequestId = ++requestId;

      try {
        const user = await getCurrentSessionUser();
        if (active && currentRequestId === requestId) {
          setRole(user.role);
        }
      } catch (error) {
        if (active && currentRequestId === requestId) {
          console.error('[Sidebar] Failed to load current user role:', error);
        }
      }
    };

    void loadRole();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') {
        return;
      }

      if (!session) {
        requestId += 1;
        setRole(null);
        return;
      }

      void loadRole();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const visibleNavigation =
    role === 'owner'
      ? navigation
      : navigation.filter(
          (item) =>
            item.href === '/dashboard' ||
            item.href === '/inventory' ||
            item.href === '/shopping',
        );

  const isActive = (href: string) =>
    href === '/dashboard'
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  const profileActive = isActive('/profile');

  return (
    <aside
      className={`app-sidebar ${
        isOpen ? 'app-sidebar--open' : 'app-sidebar--closed'
      }`}
    >
      <Link
        href="/dashboard"
        title="Bakso Lintang"
        onClick={onClose}
        className={`sidebar-brand ${
          !isOpen ? 'sidebar-brand--closed' : ''
        }`}
      >
        <div className="sidebar-brand-icon">
          <Package size={22} strokeWidth={1.8} />
        </div>

        {isOpen && (
          <div className="sidebar-brand-text">
            <h2 className="sidebar-brand-title">Bakso Lintang</h2>
            <p className="sidebar-brand-description">
              Inventory Forecasting
            </p>
          </div>
        )}
      </Link>

      <nav className="sidebar-navigation" aria-label="Navigasi utama">
        {visibleNavigation.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              title={!isOpen ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={`sidebar-link ${
                !isOpen ? 'sidebar-link--closed' : ''
              } ${active ? 'sidebar-link--active' : ''}`}
            >
              <Icon
                size={20}
                strokeWidth={1.8}
                className="sidebar-link-icon"
              />

              {isOpen && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <Link
          href="/profile"
          onClick={onClose}
          title={!isOpen ? 'Profil' : undefined}
          aria-current={profileActive ? 'page' : undefined}
          className={`sidebar-link ${
            !isOpen ? 'sidebar-link--closed' : ''
          } ${profileActive ? 'sidebar-link--active' : ''}`}
        >
          <UserRound
            size={20}
            strokeWidth={1.8}
            className="sidebar-link-icon"
          />

          {isOpen && <span>Profil</span>}
        </Link>
      </div>
    </aside>
  );
}
