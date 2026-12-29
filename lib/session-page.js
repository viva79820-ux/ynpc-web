import { connection } from 'next/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isAuthConfigured } from './auth-config.js';
import { auth } from './auth.js';
import { withAccountLinks } from './header-account.js';

export async function hasConfirmedSession() {
  await connection();
  if (!isAuthConfigured()) return false;
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    return Boolean(session?.user);
  } catch {
    return false;
  }
}

export async function applyAccountHeader(html) {
  return withAccountLinks(html, await hasConfirmedSession());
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
