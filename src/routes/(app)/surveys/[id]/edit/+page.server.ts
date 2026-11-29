import { SURVEY_RETENTION_DAYS } from '$app/env/private';
import { deletionDate } from '#lib/server/retention.ts';
import { getOwnedSurvey, countResponses } from '#lib/server/surveys.ts';
import { requireUser } from '#lib/server/http.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	const row = getOwnedSurvey(requireUser(locals).id, params.id);
	return {
		id: row.id,
		status: row.status,
		survey: row.data,
		responses: countResponses(row.id),
		deleteAt: deletionDate(row.createdAt, SURVEY_RETENTION_DAYS)
	};
};
