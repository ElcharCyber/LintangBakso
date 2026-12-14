
"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  Lock,
  UserRound,
  KeyRound,
} from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [secretCode, setSecretCode] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setMessage("");
    setSuccessMessage("");

    if (!secretCode.trim()) {
      setMessage("Kode rahasia Owner wajib diisi.");
      return;
    }

    if (password.length < 8) {
      setMessage("Password minimal 8 karakter.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Konfirmasi password tidak sesuai.");
      return;
    }

    try {
      setLoading(true);
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          confirmPassword,
          secretCode: secretCode.trim(),
        }),
      });

      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(
          result?.error?.message ||
            result?.message ||
            "Gagal mendaftarkan akun Owner."
        );
      }

      setSuccessMessage(
        result.message || "Akun Owner berhasil dibuat. Silakan login."
      );
      setName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setSecretCode("");
      router.replace("/login");
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Gagal mendaftarkan akun Owner."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      {/* PANEL KIRI */}
      <section className="login-hero" aria-label="Tentang Bakso Lintang">
        <div className="login-hero-decoration login-decoration-one" />
        <div className="login-hero-decoration login-decoration-two" />

        <div className="login-hero-content">
          <div className="login-brand">
            <Image
              src="/logo-lintang.jpg"
              alt="Logo Bakso Lintang"
              width={100}
              height={100}
              className="login-hero-logo"
              priority
            />

            <div>
              <h2 className="login-brand-name">Bakso Lintang</h2>
              <p className="login-brand-caption">
                Smart Purchasing & BI
              </p>
            </div>
          </div>

          <div className="login-hero-text">
            <span className="login-eyebrow">
              OWNER REGISTRATION
            </span>

            <h1 className="login-hero-title">
              Mulai Kelola Bisnis
              <span>Lebih Cerdas.</span>
            </h1>

            <p className="login-hero-description">
              Buat akun Owner untuk mengakses sistem
              manajemen dan analisis bisnis Bakso Lintang.
            </p>

            <div className="login-hero-features">
              <div className="login-feature">
                <span className="login-feature-dot" />
                Akses dashboard bisnis
              </div>

              <div className="login-feature">
                <span className="login-feature-dot" />
                Pantau penjualan dan stok
              </div>

              <div className="login-feature">
                <span className="login-feature-dot" />
                Kelola akses Kitchen Staff
              </div>
            </div>
          </div>

          <p className="login-hero-footer">
            Smart decisions, better business.
          </p>
        </div>
      </section>

      {/* PANEL KANAN */}
      <section className="login-panel">
        <div className="login-card">
          <header className="login-header">
            <Image
              src="/logo-lintang.jpg"
              alt="Logo Bakso Lintang"
              width={100}
              height={100}
              className="login-logo"
              priority
            />

            <h2 className="login-title">
              Registrasi Owner
            </h2>

            <p className="login-subtitle">
              Lengkapi data untuk membuat akun Owner.
            </p>
          </header>

          <form className="login-form" onSubmit={handleSubmit}>
            <label className="login-label" htmlFor="register-name">
              Nama Lengkap
            </label>

            <div className="login-field">
              <UserRound className="login-field-icon" size={20} />

              <input
                id="register-name"
                type="text"
                placeholder="Masukkan nama lengkap"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>

            <label className="login-label" htmlFor="register-email">
              Email
            </label>

            <div className="login-field">
              <Mail className="login-field-icon" size={20} />

              <input
                id="register-email"
                type="email"
                placeholder="Masukkan email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <label className="login-label" htmlFor="register-password">
              Password
            </label>

            <div className="login-field">
              <Lock className="login-field-icon" size={20} />

              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                placeholder="Buat password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />

              <button
                type="button"
                className="login-field-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Tampilkan atau sembunyikan password"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>

            <label
              className="login-label"
              htmlFor="register-confirm-password"
            >
              Konfirmasi Password
            </label>

            <div className="login-field">
              <Lock className="login-field-icon" size={20} />

              <input
                id="register-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Ulangi password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                required
              />

              <button
                type="button"
                className="login-field-toggle"
                onClick={() =>
                  setShowConfirmPassword(!showConfirmPassword)
                }
                aria-label="Tampilkan atau sembunyikan konfirmasi password"
              >
                {showConfirmPassword ? (
                  <EyeOff size={20} />
                ) : (
                  <Eye size={20} />
                )}
              </button>
            </div>

            <label className="login-label" htmlFor="register-secret">
              Kode Rahasia Owner
            </label>

            <div className="login-field">
              <KeyRound className="login-field-icon" size={20} />

              <input
                id="register-secret"
                type="password"
                placeholder="Masukkan kode rahasia"
                autoComplete="off"
                value={secretCode}
                onChange={(event) => setSecretCode(event.target.value)}
                required
              />
            </div>

            {message && (
              <p className="login-error" role="alert">
                {message}
              </p>
            )}

            {successMessage && (
              <p className="inventory-message success" role="status">
                {successMessage}
              </p>
            )}

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? "Memproses..." : "Daftar sebagai Owner"}
              <ArrowRight size={20} />
            </button>
          </form>

          <p className="login-footer">
            Sudah memiliki akun?{" "}
            <Link href="/login" className="login-link">
              Masuk di sini
            </Link>
          </p>
        </div>

        <p className="login-copyright">
          © 2026 Bakso Lintang. All rights reserved.
        </p>
      </section>
    </main>
  );
}
