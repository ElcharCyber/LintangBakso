import { Suspense } from 'react';
import { getCurrentUser } from '@/lib/services/auth.service';
import ProfilePageLayout from '@/components/profile/ProfilePageLayout';

async function ProfileContent() {
  const user = await getCurrentUser();
  return <ProfilePageLayout user={user} />;
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <main className="owner-dashboard">
          <div className="owner-dashboard-main">
            <div className="owner-dashboard-content">
              <p>Memuat profil...</p>
            </div>
          </div>
        </main>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
