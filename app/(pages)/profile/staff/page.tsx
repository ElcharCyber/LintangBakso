import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { requireOwner } from '@/lib/services/authorization.service';
import StaffManagementPageLayout from '@/components/profile/StaffManagementPageLayout';

async function StaffManagementContent() {
  await connection();

  let user;

  try {
    user = await requireOwner();
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      redirect('/login');
    }

    redirect('/forbidden');
  }

  return <StaffManagementPageLayout user={user} />;
}

export default function StaffManagementPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <StaffManagementContent />
    </Suspense>
  );
}