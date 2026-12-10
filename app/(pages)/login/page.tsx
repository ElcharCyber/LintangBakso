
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
  Loader2,
  Lock,
  Mail,
} from "lucide-react";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" width="21" height="21" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          remember,
        }),
        signal: controller.signal,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.message || "Email/username atau password salah."
        );
      }

      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setError("Permintaan terlalu lama. Silakan coba kembali.");
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Gagal masuk. Silakan coba lagi."
        );
      }
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }

  function handleGoogleLogin() {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/api/auth/google");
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
              src="/logo-lintang.png"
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
              SMART BUSINESS MANAGEMENT
            </span>

            <h1 className="login-hero-title">
              Kelola Bisnis Bakso
              <span>Lebih Cerdas.</span>
            </h1>

            <p className="login-hero-description">
              Dengan data yang akurat, keputusan lebih tepat,
              bisnis semakin maju.
            </p>

            <div className="login-hero-features">
              <div className="login-feature">
                <span className="login-feature-dot" />
                Prediksi penjualan lebih akurat
              </div>

              <div className="login-feature">
                <span className="login-feature-dot" />
                Pengelolaan stok lebih efisien
              </div>

              <div className="login-feature">
                <span className="login-feature-dot" />
                Rekomendasi belanja cerdas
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
              src="/logo-lintang.png"
              alt="Logo Bakso Lintang"
              width={100}
              height={100}
              className="login-logo"
              priority
            />

            <h2 className="login-title">Selamat Datang!</h2>

            <p className="login-subtitle">
              Masuk ke akun Anda untuk melanjutkan
            </p>
          </header>

          <form className="login-form" onSubmit={handleSubmit}>
            <label className="login-label" htmlFor="identifier">
              Email atau Username
            </label>

            <div className="login-field">
              <Mail className="login-field-icon" size={20} />

              <input
                id="identifier"
                type="text"
                name="identifier"
                placeholder="Masukkan email atau username"
                autoComplete="username"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
              />
            </div>

            <label className="login-label" htmlFor="password">
              Password
            </label>

            <div className="login-field">
              <Lock className="login-field-icon" size={20} />

              <input
                id="password"
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="Masukkan password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />

              <button
                type="button"
                className="login-field-toggle"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={
                  showPassword
                    ? "Sembunyikan password"
                    : "Tampilkan password"
                }
              >
                {showPassword ? (
                  <EyeOff size={20} />
                ) : (
                  <Eye size={20} />
                )}
              </button>
            </div>

            <div className="login-options">
              <label className="login-remember">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />
                <span>Ingat saya</span>
              </label>

              <Link href="/forgot-password" className="login-link">
                Lupa password?
              </Link>
            </div>

            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="login-spinner" size={20} />
                  Memproses...
                </>
              ) : (
                <>
                  Masuk
                  <ArrowRight size={20} />
                </>
              )}
            </button>
          </form>

          <div className="login-divider">
            <span>atau</span>
          </div>

          <button
            type="button"
            className="login-google"
            onClick={handleGoogleLogin}
          >
            <GoogleIcon />
            Masuk dengan Google
          </button>

          <p className="login-footer">
            Belum punya akun?{" "}
            <Link href="/register" className="login-link">Daftar sekarang</Link>
          </p>
        </div>

        <p className="login-copyright">
          Â© 2026 Bakso Lintang. All rights reserved.
        </p>
      </section>
    </main>
  );
}
