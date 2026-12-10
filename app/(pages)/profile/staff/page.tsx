import { redirect } from 'next/navigation';
import { requireOwner } from '@/lib/services/authorization.service';
import StaffManagementPageLayout from '@/components/profile/StaffManagementPageLayout';

export default async function StaffManagementPage() {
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
