import { SURVEY_RETENTION_DAYS } from '$app/env/private';
import { deletionDate } from '#lib/server/retention.ts';
import {
	deleteAllResponses,
	deleteResponse,
	getOwnedSurvey,
	listResponses
} from '#lib/server/surveys.ts';
import { requireUser } from '#lib/server/http.ts';
import { field } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	const row = getOwnedSurvey(requireUser(locals).id, params.id);
	return {
		id: row.id,
		status: row.status,
		survey: row.data,
		responses: listResponses(row.id),
		deleteAt: deletionDate(row.createdAt, SURVEY_RETENTION_DAYS)
	};
};

export const actions: Actions = {
	deleteOne: async ({ locals, params, request }) => {
		const row = getOwnedSurvey(requireUser(locals).id, params.id);
		deleteResponse(row.id, Number(field(await request.formData(), 'responseId')));
		return { deleted: 1 };
	},
	deleteAll: ({ locals, params }) => {
		const row = getOwnedSurvey(requireUser(locals).id, params.id);
		deleteAllResponses(row.id);
		return { deleted: 'all' };
	}
};
