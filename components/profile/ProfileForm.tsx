'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  Settings,
  LockKeyhole,
  Mail,
  KeyRound,
  Trash2,
  LogOut,
  ShieldCheck,
  ChevronRight,
  Info,
} from 'lucide-react';
import type { User } from '@/lib/types';

type Section = 'guide' | 'settings';

interface ProfileFormProps {
  user: User | null;
}

export default function ProfileForm({ user }: ProfileFormProps) {
  const router = useRouter();
  const isKitchenStaff = user?.role === 'kitchen_staff';

  const [activeSection, setActiveSection] = useState<Section>('settings');
  const [activeDialog, setActiveDialog] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [deleteEmail, setDeleteEmail] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const allSettings = [
    {
      title: 'Ubah Email',
      description: 'Perbarui alamat email akun',
      icon: Mail,
      action: 'email',
      href: undefined as string | undefined,
    },
    {
      title: 'Ubah Password',
      description: 'Perbarui kata sandi akun',
      icon: KeyRound,
      action: 'password',
      href: undefined as string | undefined,
    },
    {
      title: 'Keluar dari Akun',
      description: 'Akhiri sesi penggunaan akun',
      icon: LogOut,
      action: 'logout',
      href: undefined as string | undefined,
    },
    {
      title: 'Hapus Akun',
      description: 'Penghapusan akun secara permanen',
      icon: Trash2,
      action: 'delete',
      href: undefined as string | undefined,
    },
  ];

  // Untuk Kitchen Staff, hanya tampilkan opsi Keluar dari Akun.
  const settings = isKitchenStaff
    ? allSettings.filter((item) => item.action === 'logout')
    : allSettings;

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setLogoutError('');

    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Logout gagal.');
      }

      setActiveDialog(null);
      router.replace('/login');
      router.refresh();
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : 'Logout gagal.',
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeletingAccount(true);
    setDeleteError('');

    try {
      const response = await fetch('/api/auth/delete-account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: deleteEmail.trim(),
          password: deletePassword,
        }),
      });

      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(
          result?.error?.message ||
            result?.message ||
            'Gagal menghapus akun.',
        );
      }

      setActiveDialog(null);
      router.replace('/login');
      router.refresh();
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : 'Gagal menghapus akun.',
      );
    } finally {
      setIsDeletingAccount(false);
    }
  };

  return (
    <section className="profile-form">
      <div className="profile-tabs">
        <button
          type="button"
          className={activeSection === 'settings' ? 'active' : ''}
          onClick={() => setActiveSection('settings')}
        >
          <Settings size={17} />
          Pengaturan Akun
        </button>

        <button
          type="button"
          className={activeSection === 'guide' ? 'active' : ''}
          onClick={() => setActiveSection('guide')}
        >
          <BookOpen size={17} />
          Panduan & Sistem
        </button>
      </div>

      {activeSection === 'guide' && (
        <div className="profile-section-content">
          <div className="profile-section-heading">
            <h2>Panduan & Aktivitas</h2>
            <p>Informasi penggunaan dan keamanan akun Bakso Lintang.</p>
          </div>

          <div className="profile-guide-list">
            <article className="profile-guide-item">
              <div className="profile-guide-icon">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h3>Keamanan Akun</h3>
                <p>
                  Jaga kerahasiaan email dan password. Jangan membagikan
                  informasi login kepada orang lain.
                </p>
              </div>
            </article>

            <article className="profile-guide-item">
              <div className="profile-guide-icon">
                <LockKeyhole size={22} />
              </div>
              <div>
                <h3>Pengelolaan Akun</h3>
                <p>
                  Pastikan informasi akun selalu sesuai agar memudahkan
                  pengelolaan akses pengguna.
                </p>
              </div>
            </article>

            <article className="profile-guide-item">
              <div className="profile-guide-icon">
                <Info size={22} />
              </div>
              <div>
                <h3>Informasi Sistem</h3>
                <p>Bakso Lintang — Sistem manajemen operasional.</p>
                <p>Versi aplikasi: Informasi belum tersedia.</p>
              </div>
            </article>
          </div>

        </div>
      )}

      {activeSection === 'settings' && (
        <div className="profile-section-content">
          <div className="profile-section-heading">
            <h2>Pengaturan Akun</h2>
            <p>Kelola informasi dan keamanan akunmu.</p>
          </div>

          <div className="profile-settings-list">
            {settings.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  type="button"
                  className={`profile-setting-item ${
                    item.action === 'delete'
                      ? 'profile-setting-item--danger'
                      : item.action === 'logout'
                        ? 'profile-setting-item--warning'
                        : ''
                  }`}
                  key={item.action}
                  onClick={() => {
                    if (item.href) {
                      router.push(item.href);
                      return;
                    }

                    setLogoutError('');
                    setDeleteError('');
                    setActiveDialog(item.action);
                  }}
                >
                  <div className="profile-setting-icon">
                    <Icon size={20} />
                  </div>

                  <div className="profile-setting-text">
                    <strong>{item.title}</strong>
                    <span>{item.description}</span>
                  </div>

                  <ChevronRight size={19} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeDialog && (
        <div
          className="profile-dialog-overlay"
          onClick={() => {
            if (!isLoggingOut && !isDeletingAccount) {
              setActiveDialog(null);
              setLogoutError('');
              setDeleteError('');
            }
          }}
        >
          <div
            className="profile-dialog"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <h3>
              {activeDialog === 'email' && 'Konfirmasi Perubahan Email'}
              {activeDialog === 'password' && 'Konfirmasi Password'}
              {activeDialog === 'logout' && 'Konfirmasi Keluar'}
              {activeDialog === 'delete' && 'Konfirmasi Hapus Akun'}
            </h3>

            <p>
              {activeDialog === 'email' &&
                'Masukkan password untuk mengonfirmasi perubahan email.'}
              {activeDialog === 'password' &&
                'Masukkan password saat ini untuk melanjutkan.'}
              {activeDialog === 'logout' &&
                'Apakah kamu yakin ingin keluar dari akun?'}
              {activeDialog === 'delete' &&
                'Penghapusan akun bersifat permanen dan tidak dapat dibatalkan. Masukkan email dan password untuk konfirmasi.'}
            </p>

            {activeDialog === 'delete' && (
              <input
                type="email"
                placeholder="Email akun"
                className="profile-dialog-input"
                value={deleteEmail}
                onChange={(event) => setDeleteEmail(event.target.value)}
              />
            )}

            {activeDialog !== 'logout' && (
              <input
                type="password"
                placeholder="Password"
                className="profile-dialog-input"
                value={
                  activeDialog === 'delete'
                    ? deletePassword
                    : undefined
                }
                onChange={
                  activeDialog === 'delete'
                    ? (event) => setDeletePassword(event.target.value)
                    : undefined
                }
              />
            )}

            {activeDialog === 'logout' && logoutError && (
              <p className="profile-dialog-warning">
                {logoutError}
              </p>
            )}

            {activeDialog === 'delete' && deleteError && (
              <p className="profile-dialog-warning">{deleteError}</p>
            )}

            <div className="profile-dialog-actions">
              <button
                type="button"
                className="profile-button-secondary"
                disabled={isLoggingOut || isDeletingAccount}
                onClick={() => {
                  setActiveDialog(null);
                  setLogoutError('');
                  setDeleteError('');
                }}
              >
                Batal
              </button>

              <button
                type="button"
                className="profile-button-primary"
                disabled={isLoggingOut || isDeletingAccount}
                onClick={() => {
                  if (activeDialog === 'logout') {
                    void handleLogout();
                    return;
                  }

                  if (activeDialog === 'delete') {
                    void handleDeleteAccount();
                    return;
                  }

                  setActiveDialog(null);
                }}
              >
                {activeDialog === 'logout'
                  ? isLoggingOut
                    ? 'Sedang Keluar...'
                    : 'Keluar'
                  : activeDialog === 'delete'
                    ? isDeletingAccount
                      ? 'Menghapus...'
                      : 'Hapus Akun'
                    : 'Tutup'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
