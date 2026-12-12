'use client';

import { useState } from 'react';
import {
  ChevronDown,
  Clock3,
  History,
  Info,
  LogOut,
  Monitor,
} from 'lucide-react';

const activities = [
  {
    title: 'Login ke akun',
    description: 'Pengguna berhasil masuk ke aplikasi Bakso Lintang.',
    date: '8 Desember 2026',
    time: '08.30 WIB',
    icon: LogOut,
  },
  {
    title: 'Membuka halaman Profil',
    description: 'Pengguna membuka halaman informasi akun.',
    date: '8 Desember 2026',
    time: '08.35 WIB',
    icon: Monitor,
  },
  {
    title: 'Membuka halaman Dashboard',
    description: 'Pengguna mengakses ringkasan operasional.',
    date: '7 Desember 2026',
    time: '16.20 WIB',
    icon: Monitor,
  },
  {
    title: 'Login ke akun',
    description: 'Pengguna berhasil masuk ke aplikasi Bakso Lintang.',
    date: '7 Desember 2026',
    time: '08.15 WIB',
    icon: LogOut,
  },
];

export default function ProfileActivity() {
  const [showAll, setShowAll] = useState(false);
  const visibleActivities = showAll
    ? activities
    : activities.slice(0, 3);

  return (
    <section className="profile-activity-section">
      <div className="profile-activity-heading">
        <div>
          <h2>
            <History size={21} />
            Riwayat Aktivitas Akun
          </h2>
          <p>Daftar aktivitas penggunaan akun.</p>
        </div>
        <span className="profile-activity-count">
          {activities.length} Aktivitas
        </span>
      </div>

      <div className="profile-activity-notice">
        <Info size={16} />
        <span>
          Data berikut merupakan simulasi tampilan, belum berasal dari
          catatan aktivitas database.
        </span>
      </div>

      <div className="profile-activity-list">
        {visibleActivities.map((activity, index) => {
          const Icon = activity.icon;

          return (
            <article
              className="profile-activity-item"
              key={`${activity.title}-${activity.date}-${index}`}
            >
              <div className="profile-activity-icon">
                <Icon size={19} />
              </div>
              <div className="profile-activity-info">
                <strong>{activity.title}</strong>
                <p>{activity.description}</p>
                <span>
                  <Clock3 size={13} />
                  {activity.date} · {activity.time}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {activities.length > 3 && (
        <button
          type="button"
          className="profile-activity-toggle"
          onClick={() => setShowAll((previous) => !previous)}
        >
          {showAll ? 'Tampilkan Lebih Sedikit' : 'Lihat Semua'}
          <ChevronDown
            size={17}
            className={showAll ? 'rotated' : ''}
          />
        </button>
      )}
    </section>
  );
}
