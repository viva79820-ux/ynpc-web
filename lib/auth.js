import { APIError, betterAuth, getCurrentAdapter } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { after } from 'next/server';
import { allowAccountDelete, isAuthConfigured } from './auth-config.js';
import { getAuthPool } from './auth-pool.js';
import { sendResetPassword, sendVerificationEmail } from './auth-mail.js';
import { signupPolicyRecord } from './signup-consent.js';

// Keep the HTTP response independent of mail delivery. Next.js after() uses waitUntil on Vercel.
function runAuthBackgroundTask(promise) {
  const tracked = Promise.resolve(promise).catch(() => {});
  try {
    after(() => tracked);
  } catch {
    // Auth CLI loads this module outside a Next.js request.
  }
}

function queueAuthMail(task) {
  runAuthBackgroundTask(Promise.resolve().then(task));
}

const bindEmailVerificationToUser = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== '/verify-email') return;

  const { adapter, options } = ctx.context;
  let verifiedUserId;

  // Better Auth calls this after checking the token and matching it to the user.
  // Keep that ID in this request so cleanup and re-signup cannot retarget the update.
  return {
    context: {
      context: {
        options: {
          emailVerification: {
            async beforeEmailVerification(user, request) {
              await options.emailVerification.beforeEmailVerification?.(user, request);
              verifiedUserId = user.id;
            },
          },
        },
        internalAdapter: {
          async updateUserByEmail(email, data) {
            if (!verifiedUserId) return null;
            const currentAdapter = await getCurrentAdapter(adapter);
            return currentAdapter.update({
              model: 'user',
              where: [
                { field: 'id', value: verifiedUserId },
                { field: 'email', value: email.toLowerCase() },
              ],
              update: data,
            });
          },
        },
      },
    },
  };
});

function createAuth() {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: getAuthPool(),
    hooks: { before: bindEmailVerificationToUser },
    databaseHooks: {
      user: {
        create: {
          async before(_user, ctx) {
            if (ctx?.path !== '/sign-up/email') return;
            const record = signupPolicyRecord();
            if (!record) {
              throw new APIError('BAD_REQUEST', { message: '이용약관 동의와 개인정보 처리방침 확인이 필요합니다.' });
            }
            // Insert both records with the new user before sending verification mail.
            return { data: record };
          },
        },
      },
    },
    rateLimit: {
      storage: 'database',
    },
    advanced: {
      backgroundTasks: {
        handler: runAuthBackgroundTask,
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async (payload) => {
        queueAuthMail(() => sendResetPassword(payload));
      },
      onExistingUserSignUp: async ({ user }) => {
        if (user.emailVerified) return;
        queueAuthMail(() => getAuth().api.sendVerificationEmail({
          body: {
            email: user.email,
            callbackURL: '/login?verified=1',
          },
        }));
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: async (payload) => {
        queueAuthMail(() => sendVerificationEmail(payload));
      },
      afterEmailVerification: async (user) => {
        // Cleanup can delete the account between Better Auth's lookup and update.
        if (!user) {
          throw new APIError('UNAUTHORIZED', { message: '이메일을 확인할 수 없습니다.' });
        }
      },
    },
    user: {
      deleteUser: {
        enabled: allowAccountDelete(),
      },
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'customer',
          input: false,
        },
        termsVersion: {
          type: 'string',
          required: false,
          input: false,
          returned: false,
        },
        termsAgreedAt: {
          type: 'date',
          required: false,
          input: false,
          returned: false,
        },
        privacyVersion: {
          type: 'string',
          required: false,
          input: false,
          returned: false,
        },
        privacyAgreedAt: {
          type: 'date',
          required: false,
          input: false,
          returned: false,
        },
        privacyAcknowledgedVersion: {
          type: 'string',
          required: false,
          input: false,
          returned: false,
        },
        privacyAcknowledgedAt: {
          type: 'date',
          required: false,
          input: false,
          returned: false,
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
