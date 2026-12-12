'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Users, ArrowRight } from 'lucide-react';
import type { User } from '@/lib/types';
import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import ProfileCard from '@/components/profile/ProfileCard';
import ProfileForm from '@/components/profile/ProfileForm';
import ProfileActivity from '@/components/profile/ProfileActivity';

interface ProfilePageLayoutProps {
  user: User | null;
}

export default function ProfilePageLayout({
  user,
}: ProfilePageLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Profil"
          description="Kelola informasi dan pengaturan akun Bakso Lintang."
          onMenuClick={() => setSidebarOpen((prev) => !prev)}
          user={user}
        />

        <div className="owner-dashboard-content">
          <div className="profile-page">
            <div className="profile-left-column">
              <ProfileCard user={user} />

              {user?.role === 'owner' && (
                <section className="profile-staff-card">
                  <div className="profile-staff-card-icon">
                    <Users size={22} />
                  </div>

                  <div className="profile-staff-card-content">
                    <h2>Kelola Akun Staff</h2>
                    <p>
                      Kelola akun dan akses pengguna Kitchen Staff
                      dalam operasional Bakso Lintang.
                    </p>

                    <Link
                      href="/profile/staff"
                      className="profile-staff-link"
                    >
                      Lihat Detail
                      <ArrowRight size={17} />
                    </Link>
                  </div>
                </section>
              )}

              <ProfileActivity />
            </div>

            <ProfileForm user={user} />
          </div>
        </div>
      </main>
    </div>
  );
}
