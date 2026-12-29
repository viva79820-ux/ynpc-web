import { connection } from 'next/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isAuthConfigured } from './auth-config.js';
import { requireStaff } from './staff-auth.js';

export async function requireStaffPage() {
  await connection();
  if (!isAuthConfigured()) {
    return { kind: 'preparing' };
  }
  const result = await requireStaff(await headers());
  if (result.status === 401) {
    redirect('/login');
  }
  if (!result.ok) {
    return { kind: 'forbidden' };
  }
  return { kind: 'ok' };
}
