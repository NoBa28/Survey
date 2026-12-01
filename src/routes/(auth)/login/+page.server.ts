import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth } from '#lib/server/auth.ts';
import { field, rawField } from '#lib/server/forms.ts';
import { allow } from '#lib/server/rate-limit.ts';
import { safeRedirectPath } from '#lib/server/http.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, url, locals }) => {
		const form = await request.formData();
		const email = field(form, 'email');
		// auth.api.* calls bypass Better Auth's own rate limiter (it only runs for /api/auth/*).
		if (!allow('login:' + locals.clientIp, 10, 15 * 60_000))
			return fail(429, {
				email,
				message: 'Zu viele Anmeldeversuche. Bitte in einigen Minuten erneut versuchen.'
			});
		try {
			await auth.api.signInEmail({ body: { email, password: rawField(form, 'password') } });
		} catch (e) {
			if (e instanceof APIError)
				return fail(400, { email, message: 'E-Mail oder Passwort ist falsch.' });
			throw e;
		}
		redirect(303, safeRedirectPath(url.searchParams.get('next'), url.origin, '/surveys'));
	}
};
