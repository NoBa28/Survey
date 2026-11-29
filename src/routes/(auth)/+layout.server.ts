import { redirect } from '@sveltejs/kit';
import { registrationOpen } from '#lib/server/auth.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (locals.user) redirect(303, '/surveys');
	return { canRegister: await registrationOpen() };
};
