import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Real mail sending is later work. Local tests capture the verification token only.
export async function sendVerificationEmail({ user, url, token }) {
  if (process.env.YNPC_AUTH_TEST_CAPTURE !== '1') {
    return;
  }

  const dir = path.join(process.cwd(), '.auth-test');
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${encodeURIComponent(user.email)}.json`);
  await writeFile(file, JSON.stringify({ email: user.email, url, token }));
}
