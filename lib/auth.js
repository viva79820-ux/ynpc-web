import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { getAuthPool } from './auth-pool.js';
import { sendVerificationEmail } from './auth-mail.js';

function createAuth() {
  return betterAuth({
    database: getAuthPool(),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
    },
    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail,
    },
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'customer',
          input: false,
        },
      },
    },
    plugins: [nextCookies()],
  });
}

let instance;

export function getAuth() {
  if (!instance) {
    instance = createAuth();
  }
  return instance;
}

const lazyAuth = {
  handler(request) {
    return getAuth().handler(request);
  },
  get api() {
    return getAuth().api;
  },
  get options() {
    return getAuth().options;
  },
};

export const auth = process.env.DATABASE_URL ? getAuth() : lazyAuth;
