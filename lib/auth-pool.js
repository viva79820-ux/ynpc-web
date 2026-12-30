import { checkServerIdentity } from 'node:tls';
import { Pool } from 'pg';

let pool;

export function getAuthPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is not set');
    }
    const ca = process.env.DATABASE_TLS_CA;
    const serverName = process.env.DATABASE_TLS_SERVER_NAME;
    if (Boolean(ca) !== Boolean(serverName)) {
      throw new Error('Both database TLS settings are required');
    }
    if (ca) {
      const { searchParams } = new URL(connectionString);
      if (['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert'].some((key) => searchParams.has(key))) {
        throw new Error('Database URL SSL options would override the configured TLS certificate');
      }
    }
    pool = new Pool({
      connectionString,
      ...(ca ? {
        ssl: {
          ca,
          // The database certificate names the service behind the public TCP proxy.
          checkServerIdentity: (_host, certificate) => checkServerIdentity(serverName, certificate),
        },
        enableChannelBinding: true,
      } : {}),
      max: 1,
      idleTimeoutMillis: 5000,
    });
  }
  return pool;
}
