'use client';

import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  Camera,
  Eye,
  EyeOff,
  Info,
  User as UserIcon,
  UserPlus,
  Users,
} from 'lucide-react';
import type { User } from '@/lib/types';
import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';

interface StaffManagementPageLayoutProps {
  user: User;
}

interface StaffAccount {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
}

const MAX_PHOTO_SIZE = 2 * 1024 * 1024; // 2 MB
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function StaffManagementPageLayout({
  user,
}: StaffManagementPageLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Form pembuatan akun
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [formInfo, setFormInfo] = useState('');

  // Daftar akun staff. Masih kosong sampai backend tersedia.
  // TODO: isi dari GET /api/staff saat kontrak backend sudah disepakati.
  const [staffAccounts] = useState<StaffAccount[]>([]);

  // Bersihkan object URL preview agar tidak bocor memori.
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setFormError('');
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFormError('File foto harus berupa gambar (JPG, PNG, atau WebP).');
      return;
    }

    if (file.size > MAX_PHOTO_SIZE) {
      setFormError('Ukuran foto maksimal 2 MB.');
      return;
    }

    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    setFormInfo('');

    if (!name.trim()) {
      setFormError('Nama staff wajib diisi.');
      return;
    }

    if (!EMAIL_PATTERN.test(email.trim())) {
      setFormError('Format email belum benar.');
      return;
    }

    if (password.length < 8) {
      setFormError('Password minimal 8 karakter.');
      return;
    }

    // TODO: kirim ke backend, mis. POST /api/staff dengan FormData
    // (name, email, password, photoFile), lalu refresh daftar akun.
    // Password tidak boleh disimpan di state setelah berhasil dikirim.
    void photoFile;

    setFormInfo(
      'Formulir sudah valid, tetapi akun belum dibuat karena backend pengelolaan akun belum terhubung.',
    );
  };

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Kelola Akun Staff"
          description="Kelola akun Kitchen Staff Bakso Lintang."
          onMenuClick={() => setSidebarOpen((prev) => !prev)}
          user={user}
        />

        <div className="owner-dashboard-content">
          <div className="staff-management-page">
            <Link href="/profile" className="staff-management-back">
              <ArrowLeft size={18} />
              Kembali ke Profil
            </Link>

            {/* ===== Bagian atas: buat akun ===== */}
            <section className="staff-management-card">
              <div className="staff-management-heading">
                <div className="profile-staff-card-icon">
                  <UserPlus size={24} />
                </div>

                <div>
                  <h2>Buat Akun Staff</h2>
                  <p>
                    Tambahkan foto, email, dan password untuk akun Kitchen
                    Staff baru.
                  </p>
                </div>
              </div>

              <form className="staff-form" onSubmit={handleSubmit} noValidate>
                <div className="staff-form-photo">
                  <div className="staff-form-avatar">
                    {photoPreview ? (
                      <Image
                        src={photoPreview}
                        alt="Pratinjau foto staff"
                        width={88}
                        height={88}
                        unoptimized
                      />
                    ) : (
                      <UserIcon size={36} />
                    )}
                  </div>

                  <label className="profile-button-secondary staff-form-photo-button">
                    <Camera size={17} />
                    {photoPreview ? 'Ganti foto' : 'Pilih foto'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoChange}
                      hidden
                    />
                  </label>
                  <span className="staff-form-hint">
                    JPG, PNG, atau WebP. Maksimal 2 MB.
                  </span>
                </div>

                <div className="staff-form-fields">
                  <label className="staff-form-field">
                    <span>Nama</span>
                    <input
                      type="text"
                      className="staff-form-input"
                      placeholder="Nama lengkap staff"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="off"
                    />
                  </label>

                  <label className="staff-form-field">
                    <span>Email</span>
                    <input
                      type="email"
                      className="staff-form-input"
                      placeholder="staff@baksolintang.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="off"
                    />
                  </label>

                  <label className="staff-form-field">
                    <span>Password</span>
                    <div className="staff-form-password">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="staff-form-input"
                        placeholder="Minimal 8 karakter"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        className="staff-form-password-toggle"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? 'Sembunyikan password'
                            : 'Tampilkan password'
                        }
                      >
                        {showPassword ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>
                    </div>
                  </label>

                  {formError && (
                    <p className="staff-form-error" role="alert">
                      {formError}
                    </p>
                  )}

                  {formInfo && (
                    <p className="staff-form-info" role="status">
                      {formInfo}
                    </p>
                  )}

                  <div className="staff-form-actions">
                    <button type="submit" className="profile-button-primary">
                      Buat akun
                    </button>
                  </div>
                </div>
              </form>
            </section>

            {/* ===== Bagian bawah: daftar akun ===== */}
            <section className="staff-management-card">
              <div className="staff-management-heading">
                <div className="profile-staff-card-icon">
                  <Users size={24} />
                </div>

                <div>
                  <h2>Akun Staff Terdaftar</h2>
                  <p>
                    {staffAccounts.length} akun Kitchen Staff di Bakso
                    Lintang.
                  </p>
                </div>
              </div>

              {staffAccounts.length === 0 ? (
                <div className="staff-management-notice">
                  <Info size={19} />
                  <div>
                    <strong>Belum ada data akun staff</strong>
                    <p>
                      Daftar belum dapat ditampilkan karena layanan
                      pengelolaan akun masih menunggu implementasi dan
                      kesepakatan kontrak Backend.
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="staff-list">
                  {staffAccounts.map((staff) => (
                    <li className="staff-list-item" key={staff.id}>
                      <div className="staff-form-avatar staff-list-avatar">
                        {staff.avatarUrl ? (
                          <Image
                            src={staff.avatarUrl}
                            alt={`Foto ${staff.name}`}
                            width={48}
                            height={48}
                            unoptimized
                          />
                        ) : (
                          <UserIcon size={22} />
                        )}
                      </div>

                      <div className="staff-list-info">
                        <strong>{staff.name}</strong>
                        <span>{staff.email}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
