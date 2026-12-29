import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { isAuthConfigured } from './auth-config.js';
import { getAuthPool } from './auth-pool.js';
import { sendResetPassword, sendVerificationEmail } from './auth-mail.js';

function createAuth() {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: getAuthPool(),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword,
      onExistingUserSignUp: async ({ user }) => {
        if (user.emailVerified) return;
        await getAuth().api.sendVerificationEmail({
          body: {
            email: user.email,
            callbackURL: '/login?verified=1',
          },
        });
      },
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
  handler() {
    throw new Error('Auth is not configured');
  },
  get api() {
    throw new Error('Auth is not configured');
  },
  get options() {
    throw new Error('Auth is not configured');
  },
};

export const auth = isAuthConfigured() ? getAuth() : lazyAuth;
