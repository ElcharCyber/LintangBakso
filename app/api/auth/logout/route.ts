
import { NextResponse } from 'next/server';
import { logout } from '@/lib/services/auth.service';

export async function POST() {
  try {
    await logout();

    return NextResponse.json({
      success: true,
      message: 'Logout berhasil.',
      data: null,
      meta: {
        timestamp: new Date().toISOString(),
      },
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: 'Gagal keluar dari akun.',
        data: null,
        meta: {
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500 },
    );
  }
}
