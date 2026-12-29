const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const grantStaffMessages = {
  localOnly: '직원 지정은 로컬에서만 실행할 수 있습니다.',
  needDatabase: '연결 설정이 필요합니다.',
  needEmail: '이메일 인증을 마친 계정 하나의 이메일을 지정해 주세요.',
  missing: '해당 계정을 찾을 수 없습니다.',
  unverified: '이메일 인증을 마친 계정만 직원으로 지정할 수 있습니다.',
  already: '이미 직원입니다. 변경하지 않았습니다.',
  granted: '대상 계정을 직원으로 지정했습니다.',
  failed: '직원 지정에 실패했습니다.',
};

export function allowLocalStaffGrant() {
  return !process.env.VERCEL;
}

export function grantStaffEmail(argv) {
  const args = Array.isArray(argv) ? argv.filter((value) => value !== '--') : [];
  if (args.length !== 1) return '';
  const email = String(args[0] ?? '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) return '';
  return email;
}

export async function grantStaffRole(query, email) {
  const found = await query(
    'select id, "emailVerified", role from "user" where email = $1',
    [email],
  );
  if (found.rowCount !== 1) {
    return { ok: false, changed: false, message: grantStaffMessages.missing };
  }

  const user = found.rows[0];
  if (!user.emailVerified) {
    return { ok: false, changed: false, message: grantStaffMessages.unverified };
  }
  if (user.role === 'staff') {
    return { ok: true, changed: false, message: grantStaffMessages.already };
  }

  const updated = await query(
    `update "user"
        set role = 'staff',
            "updatedAt" = CURRENT_TIMESTAMP
      where id = $1
        and email = $2
        and "emailVerified" = true
        and role = 'customer'`,
    [user.id, email],
  );
  if (updated.rowCount !== 1) {
    return { ok: false, changed: false, message: grantStaffMessages.failed };
  }
  return { ok: true, changed: true, message: grantStaffMessages.granted };
}
