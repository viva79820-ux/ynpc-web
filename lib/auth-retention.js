export async function cleanUpAuthRecords(pool) {
  const client = await pool.connect();
  let discardClient = false;

  try {
    await client.query('begin isolation level read committed');
    await client.query("set local lock_timeout = '5s'");
    await client.query("set local statement_timeout = '30s'");

    // The YNPC namespace and job ID identify this cleanup across function instances.
    const { rows: [{ acquired }] } = await client.query(
      'select pg_try_advisory_xact_lock(1498304579, 1) as acquired',
    );
    if (!acquired) {
      await client.query('rollback');
      return { unverifiedCustomers: 0, expiredSessions: 0, expiredPasswordResets: 0, staleRateLimits: 0 };
    }

    // At READ COMMITTED, DELETE rechecks the row after a concurrent email confirmation.
    // Delete users first so their foreign keys handle dependent records in the same transaction.
    const customers = await client.query(`
      delete from public."user"
      where "role" = 'customer'
        and "emailVerified" = false
        and "createdAt" < transaction_timestamp() - interval '168 hours'
    `);
    const sessions = await client.query(`
      delete from public."session"
      where "expiresAt" <= transaction_timestamp()
    `);
    const passwordResets = await client.query(`
      delete from public."verification"
      where "passwordResetUserId" is not null
        and "expiresAt" <= transaction_timestamp()
    `);
    const rateLimits = await client.query(`
      delete from public."rateLimit"
      where "lastRequest" < floor(extract(epoch from transaction_timestamp()) * 1000)::bigint - 3600000
    `);

    await client.query('commit');
    return {
      unverifiedCustomers: customers.rowCount,
      expiredSessions: sessions.rowCount,
      expiredPasswordResets: passwordResets.rowCount,
      staleRateLimits: rateLimits.rowCount,
    };
  } catch (error) {
    try {
      await client.query('rollback');
    } catch {
      discardClient = true;
    }
    throw error;
  } finally {
    client.release(discardClient);
  }
}
