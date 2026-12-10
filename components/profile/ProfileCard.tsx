'use client';

import { User, Mail, Phone, Shield } from 'lucide-react';
import type { User as UserType } from '@/lib/types';
import Image from 'next/image';

interface ProfileCardProps {
  user: UserType | null;
}

export default function ProfileCard({ user }: ProfileCardProps) {
  if (!user) {
    return (
      <section className="profile-card">
        <div className="profile-empty">
          <User size={36} />
          <h3>Data akun tidak tersedia</h3>
          <p>Silakan masuk kembali untuk melihat informasi profil.</p>
        </div>
      </section>
    );
  }

  const roleLabel =
    user.role === 'owner' ? 'Owner / Kasir' : 'Staff Dapur';

  return (
    <section className="profile-card">
      <div className="profile-card-header">
        <div className="profile-avatar">
          {user.avatarUrl ? (
            <Image
              src={user.avatarUrl}
              alt="Foto profil"
              width={76}
              height={76}
              unoptimized
            />
          ) : (
            <User size={34} />
          )}
        </div>

        <div>
          <h2>{user.name}</h2>
          <span className="profile-role">{roleLabel}</span>
        </div>
      </div>

      <div className="profile-information">
        <div className="profile-information-item">
          <Mail size={19} />
          <div>
            <span>Email</span>
            <strong>{user.email}</strong>
          </div>
        </div>

        <div className="profile-information-item">
          <Phone size={19} />
          <div>
            <span>Nomor Telepon</span>
            <strong>{user.phone || 'Belum ditambahkan'}</strong>
          </div>
        </div>

        <div className="profile-information-item">
          <Shield size={19} />
          <div>
            <span>Hak Akses</span>
            <strong>{roleLabel}</strong>
          </div>
        </div>
      </div>
    </section>
  );
}
