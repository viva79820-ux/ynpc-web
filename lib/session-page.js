import { connection } from 'next/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isAuthConfigured } from './auth-config.js';
import { auth } from './auth.js';

export async function requireSessionPage() {
  await connection();
  if (!isAuthConfigured()) {
    return { kind: 'preparing' };
  }
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    redirect('/login');
  }
  return {
    kind: 'ok',
    name: session.user.name || '',
    email: session.user.email || '',
    emailVerified: Boolean(session.user.emailVerified),
  };
}
