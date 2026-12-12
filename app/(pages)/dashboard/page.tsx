import { Suspense } from 'react';
import { connection } from 'next/server';
import { getCurrentUser } from '@/lib/services/auth.service';
import OwnerDashboard from '@/components/dashboard/OwnerDashboard';
import StaffDashboard from '@/components/dashboard/StaffDashboard';
import {
  PREVIEW_STAFF_USER,
  getStaffPreviewData,
} from '@/lib/staff-preview';

type DashboardPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function DashboardContent({ searchParams }: DashboardPageProps) {
  await connection();
  const resolvedSearchParams = await searchParams;
  const preview =
    typeof resolvedSearchParams.preview === 'string'
      ? resolvedSearchParams.preview
      : undefined;

  // SEMENTARA: buka /dashboard?preview=staff saat `npm run dev`
  // untuk melihat dashboard staf tanpa login dan tanpa backend.
  if (process.env.NODE_ENV === 'development' && preview === 'staff') {
    return (
      <StaffDashboard
        user={PREVIEW_STAFF_USER}
        preview={getStaffPreviewData()}
      />
    );
  }

  const user = await getCurrentUser();

  if (user?.role === 'kitchen_staff') {
    return <StaffDashboard user={user} />;
  }

  return <OwnerDashboard />;
}

export default function DashboardPage({ searchParams }: DashboardPageProps) {
  return (
    <Suspense
      fallback={
        <main className="owner-dashboard">
          <div className="owner-dashboard-main">
            <div className="owner-dashboard-content">
              <p>Memuat dashboard...</p>
            </div>
          </div>
        </main>
      }
    >
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}
