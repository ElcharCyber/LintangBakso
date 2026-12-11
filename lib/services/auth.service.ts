import type { User } from '@/lib/types';
import { createClient } from '@/lib/supabase/server';

export interface LoginPayload {
  email: string;
  password: string;
}

export class AuthServiceError extends Error {
  code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'INTERNAL_ERROR';
  status: 401 | 403 | 500;

  constructor(
    code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'INTERNAL_ERROR',
    message: string,
    status: 401 | 403 | 500,
  ) {
    super(message);
    this.name = 'AuthServiceError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Login menggunakan Supabase Auth.
 * Sesi akan dikelola melalui cookie oleh Supabase SSR.
 */
export async function login(payload: LoginPayload): Promise<User> {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: payload.email,
    password: payload.password,
  });

  if (error || !data.user) {
    throw new AuthServiceError(
      'UNAUTHORIZED',
      'Email atau password salah',
      401,
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, avatar_url, role, created_at')
    .eq('id', data.user.id)
    .single();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    throw new AuthServiceError(
      'FORBIDDEN',
      'Profil pengguna tidak ditemukan.',
      403,
    );
  }

  return {
    id: profile.id,
    name: profile.full_name,
    email: profile.email ?? data.user.email ?? payload.email,
    phone: profile.phone,
    avatarUrl: profile.avatar_url,
    role: profile.role,
    createdAt: profile.created_at,
  };
}

/**
 * Logout dan hapus sesi autentikasi.
 */
export async function logout(): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new AuthServiceError(
      'INTERNAL_ERROR',
      'Gagal keluar dari akun.',
      500,
    );
  }
}

/**
 * Mengambil pengguna yang sedang login.
 */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = await createClient();

  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError || !authData.user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, avatar_url, role, created_at')
    .eq('id', authData.user.id)
    .single();

  if (profileError || !profile) {
    return null;
  }

  return {
    id: profile.id,
    name: profile.full_name,
    email: profile.email ?? authData.user.email ?? '',
    phone: profile.phone,
    avatarUrl: profile.avatar_url,
    role: profile.role,
    createdAt: profile.created_at,
  };
}
