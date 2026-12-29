import { connection } from 'next/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isAuthConfigured } from './auth-config.js';
import { auth } from './auth.js';
import { withAccountLinks } from './header-account.js';

export async function confirmedAccount() {
  await connection();
  if (!isAuthConfigured()) return null;
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) return null;
    return { staff: session.user.emailVerified === true && session.user.role === 'staff' };
  } catch {
    return null;
  }
}

export async function applyAccountHeader(html) {
  return withAccountLinks(html, await confirmedAccount());
}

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
