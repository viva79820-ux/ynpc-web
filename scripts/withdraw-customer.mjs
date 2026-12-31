import { getAuthPool } from '../lib/auth-pool.js';

async function withdrawCustomer(client, email, expectedId) {
  const execute = Boolean(expectedId);
  // Wait for any in-progress reset insert, then read the committed reset rows.
  await client.query(execute
    ? 'begin isolation level read committed'
    : 'begin isolation level repeatable read read only');
  try {
    const { rows: [customer] } = await client.query(
      `select id, role from "user" where email = $1 ${execute ? 'for update' : ''}`,
      [email],
    );
    let result;
    if (!customer) {
      result = { status: 'missing' };
    } else if (customer.role !== 'customer') {
      result = { status: 'refused' };
    } else if (execute && customer.id !== expectedId) {
      result = { status: 'mismatch' };
    } else if (execute) {
      const params = [customer.id];
      const resets = await client.query('delete from "verification" where "passwordResetUserId" = $1', params);
      const sessions = await client.query('delete from "session" where "userId" = $1', params);
      const accounts = await client.query('delete from "account" where "userId" = $1', params);
      const users = await client.query(`delete from "user" where id = $1 and role = 'customer'`, params);
      if (users.rowCount !== 1) throw new Error('Customer deletion was not applied');
      result = {
        status: 'deleted',
        id: customer.id,
        counts: { users: users.rowCount, accounts: accounts.rowCount, sessions: sessions.rowCount, resets: resets.rowCount },
      };
    } else {
      const { rows: [counts] } = await client.query(
        `select 1 as users,
                (select count(*) from "account" where "userId" = $1) as accounts,
                (select count(*) from "session" where "userId" = $1) as sessions,
                (select count(*) from "verification" where "passwordResetUserId" = $1) as resets`,
        [customer.id],
      );
      result = { status: 'preview', id: customer.id, counts };
    }
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  }
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

async function main(args) {
  const email = args[0]?.trim().toLowerCase();
  const execute = args[1] === '--execute';
  const expectedId = execute ? args[2] : undefined;
  if (args.length !== (execute ? 3 : 1)
    || (execute && (!expectedId?.trim() || expectedId.startsWith('--')))
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '')) {
    return fail('사용법 안내 · npm run --silent withdraw-customer -- <이메일> [--execute <회원 ID>]');
  }
  if (process.env.VERCEL) return fail('탈퇴 명령은 로컬 터미널에서만 실행할 수 있습니다.');
  if (!process.env.DATABASE_URL?.trim()) return fail('현재 터미널에 DATABASE_URL 연결 설정이 필요합니다.');

  const pool = getAuthPool();
  try {
    const client = await pool.connect();
    try {
      const result = await withdrawCustomer(client, email, expectedId);
      if (result.status === 'refused') return fail('고객 계정만 탈퇴 처리할 수 있습니다. 변경 0건.');
      if (result.status === 'mismatch') return fail('미리보기의 회원 ID와 현재 회원 ID가 다릅니다. 변경 0건.');
      if (result.status === 'missing') {
        console.log('해당 이메일의 계정을 찾을 수 없습니다. 변경 0건.');
        return;
      }
      const { users, accounts, sessions, resets } = result.counts;
      const label = execute ? '삭제 완료' : '삭제 예정 (변경 0건)';
      console.log(`대상 회원 ID ${result.id}`);
      console.log(`${label} · 회원 ${users}건, 로그인 계정 ${accounts}건, 세션 ${sessions}건, 재설정 값 ${resets}건`);
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

try {
  await main(process.argv.slice(2));
} catch {
  fail('탈퇴 명령 처리에 실패했습니다. 미리보기로 현재 상태를 확인해 주세요.');
}
