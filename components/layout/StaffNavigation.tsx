
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { House, Boxes, ShoppingBag, UserRound } from 'lucide-react';

type StaffNavigationProps = {
  isOpen: boolean;
  onClose: () => void;
};

const navigation = [
  {
    label: 'Beranda',
    href: '/dashboard',
    icon: House,
  },
  {
    label: 'Inventaris Bahan Baku',
    href: '/inventory',
    icon: Boxes,
  },
  {
    label: 'Smart Belanja',
    href: '/shopping',
    icon: ShoppingBag,
  },
  {
    label: 'Profil',
    href: '/profile',
    icon: UserRound,
  },
];

export default function StaffNavigation({
  isOpen,
  onClose,
}: StaffNavigationProps) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === '/dashboard'
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav className="sidebar-navigation" aria-label="Navigasi Kitchen Staff">
      {navigation.map((item) => {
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
  );
}
