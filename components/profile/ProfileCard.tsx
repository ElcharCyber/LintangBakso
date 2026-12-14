'use client';

import Link from 'next/link';
import { User, Mail, Phone, Shield, Users, ArrowRight } from 'lucide-react';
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
  const initials = (user.name?.trim() || 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <section className="profile-card profile-hero-card">
      <div className="profile-hero-top">
        <div className="profile-card-header">
          <div className="profile-avatar profile-avatar--initials">
            {user.avatarUrl ? (
              <Image
                src={user.avatarUrl}
                alt="Foto profil"
                width={64}
                height={64}
                unoptimized
              />
            ) : (
              <span className="profile-avatar-initials">{initials}</span>
            )}
          </div>

          <div className="profile-identity">
            <h2>{user.name}</h2>
            <span className="profile-role">{roleLabel}</span>
          </div>
        </div>

        {user.role === 'owner' && (
          <Link href="/profile/staff" className="profile-staff-cta">
            <Users size={16} />
            <span>Kelola Akun Staff</span>
            <ArrowRight size={15} />
          </Link>
        )}
      </div>

      <div className="profile-information profile-information--horizontal">
        <div className="profile-information-item">
          <div className="profile-info-icon">
            <Mail size={16} />
          </div>
          <div>
            <span>Email</span>
            <strong>{user.email}</strong>
          </div>
        </div>

        <div className="profile-information-item">
          <div className="profile-info-icon">
            <Phone size={16} />
          </div>
          <div>
            <span>Nomor Telepon</span>
            <strong>{user.phone || 'Belum ditambahkan'}</strong>
          </div>
        </div>

        <div className="profile-information-item">
          <div className="profile-info-icon">
            <Shield size={16} />
          </div>
          <div>
            <span>Hak Akses</span>
            <strong>{roleLabel}</strong>
          </div>
        </div>
      </div>
    </section>
  );
}
