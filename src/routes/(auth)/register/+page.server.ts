import { error, fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth, registrationOpen } from '#lib/server/auth.ts';
import { field, rawField } from '#lib/server/forms.ts';
import { allow } from '#lib/server/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	if (!(await registrationOpen())) redirect(303, '/login');
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (!(await registrationOpen())) error(403, 'Es besteht bereits ein Konto.');
		const form = await request.formData();
		const name = field(form, 'name').slice(0, 100);
		const email = field(form, 'email').toLowerCase();
		const password = rawField(form, 'password');
		// auth.api.* calls bypass Better Auth's own rate limiter (it only runs for /api/auth/*).
		if (!allow('register:' + locals.clientIp, 5, 60 * 60_000))
			return fail(429, {
				name,
				email,
				message: 'Zu viele Versuche. Bitte später erneut versuchen.'
			});
		if (!name) return fail(400, { name, email, message: 'Bitte einen Namen angeben.' });
		if (password.length < 8)
			return fail(400, {
				name,
				email,
				message: 'Das Passwort muss mindestens 8 Zeichen lang sein.'
			});
		try {
			await auth.api.signUpEmail({ body: { name, email, password } });
		} catch (e) {
			if (e instanceof APIError) {
				const exists = /exist/i.test(e.message);
				return fail(400, {
					name,
					email,
					message: exists
						? 'Diese E-Mail-Adresse ist bereits registriert.'
						: e.message || 'Registrierung fehlgeschlagen.'
				});
			}
			throw e;
		}
		redirect(303, '/surveys');
	}
};
