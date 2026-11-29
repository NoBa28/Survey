import { ORIGIN, BETTER_AUTH_SECRET, OWNER_EMAIL } from '$app/env/private';
import { betterAuth } from 'better-auth/minimal';
import { APIError } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { count } from 'drizzle-orm';
import { db } from './db/index.ts';
import { user } from './db/schema.ts';
import { VERIFIED_IP_HEADER } from './client-ip.ts';

/** There is exactly one account: registering works only while none exists yet. */
export async function registrationOpen(): Promise<boolean> {
	const [{ n }] = await db.select({ n: count() }).from(user);
	return n === 0;
}

export const auth = betterAuth({
	baseURL: ORIGIN,
	secret: BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: 'sqlite' }),
	emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 256 },
	session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
	rateLimit: { enabled: true, window: 60, max: 30 },
	// The client IP is set only by our hook (verified, see client-ip.ts)
	advanced: { ipAddress: { ipAddressHeaders: [VERIFIED_IP_HEADER] } },
	databaseHooks: {
		session: {
			create: {
				// Data minimisation: neither the IP address nor the browser is stored
				// (rate limiting still works; it reads the IP from the request itself)
				before: (session) =>
					Promise.resolve({ data: { ...session, ipAddress: null, userAgent: null } })
			}
		},
		user: {
			create: {
				// Also applies to direct calls of /api/auth/sign-up/email
				before: async (newUser) => {
					if (!(await registrationOpen())) {
						throw new APIError('FORBIDDEN', { message: 'Es besteht bereits ein Konto.' });
					}
					if (newUser.email.toLowerCase() !== OWNER_EMAIL) {
						throw new APIError('FORBIDDEN', {
							message: 'Diese E-Mail-Adresse ist nicht für das Konto vorgesehen.'
						});
					}
				}
			}
		}
	},
	plugins: [
		sveltekitCookies(getRequestEvent) // must be the last plugin
	]
});
