import { redirect } from '@sveltejs/kit';
import { createSurvey, deleteSurvey, getOwnedSurvey, listSurveys } from '#lib/server/surveys.ts';
import { requireUser } from '#lib/server/http.ts';
import { rateLimit } from '#lib/server/rate-limit.ts';
import { field } from '#lib/server/forms.ts';
import { blankSurvey } from '#lib/survey/templates.ts';
import { deletionDate } from '#lib/server/retention.ts';
import { SURVEY_RETENTION_DAYS } from '$app/env/private';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({
	surveys: listSurveys(requireUser(locals).id).map((s) => ({
		...s,
		deleteAt: deletionDate(s.createdAt, SURVEY_RETENTION_DAYS)
	}))
});

export const actions: Actions = {
	create: ({ locals }) => {
		const user = requireUser(locals);
		rateLimit('create:' + user.id, 120, 3_600_000);
		redirect(303, `/surveys/${createSurvey(user.id, blankSurvey())}/edit`);
	},
	delete: async ({ locals, request }) => {
		const user = requireUser(locals);
		const row = getOwnedSurvey(user.id, field(await request.formData(), 'id'));
		deleteSurvey(row.id);
		return { deleted: true };
	}
};
