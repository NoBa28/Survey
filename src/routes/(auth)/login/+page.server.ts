import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth } from '#lib/server/auth.ts';
import { field, rawField } from '#lib/server/forms.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, url }) => {
		const form = await request.formData();
		const email = field(form, 'email');
		try {
			await auth.api.signInEmail({ body: { email, password: rawField(form, 'password') } });
		} catch (e) {
			if (e instanceof APIError)
				return fail(400, { email, message: 'E-Mail oder Passwort ist falsch.' });
			throw e;
		}
		const next = url.searchParams.get('next') ?? '';
		redirect(303, next.startsWith('/') && !next.startsWith('//') ? next : '/surveys');
	}
};
