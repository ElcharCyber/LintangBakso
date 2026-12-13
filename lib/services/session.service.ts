import { apiRequest } from '@/lib/api';
import type { User } from '@/lib/types';

export async function getCurrentSessionUser(): Promise<User> {
  const response = await apiRequest<{ user: User }>('/api/auth/me', {
    method: 'GET',
    cache: 'no-store',
  });

  return response.user;
}
