import { Pool } from 'pg';
import {
  allowLocalStaffGrant,
  grantStaffEmail,
  grantStaffMessages,
  grantStaffRole,
} from '../lib/grant-staff.js';

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

if (!allowLocalStaffGrant()) {
  fail(grantStaffMessages.localOnly);
} else if (!process.env.DATABASE_URL || !String(process.env.DATABASE_URL).trim()) {
  fail(grantStaffMessages.needDatabase);
} else {
  const email = grantStaffEmail(process.argv.slice(2));
  if (!email) {
    fail(grantStaffMessages.needEmail);
  } else {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 1,
      idleTimeoutMillis: 5000,
    });
    try {
      const result = await grantStaffRole(
        (sql, params) => pool.query(sql, params),
        email,
      );
      if (result.ok) console.log(result.message);
      else fail(result.message);
    } catch {
      fail(grantStaffMessages.failed);
    } finally {
      await pool.end();
    }
  }
}
