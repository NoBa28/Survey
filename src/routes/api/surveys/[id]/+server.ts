import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { getOwnedSurvey, updateSurvey } from '#lib/server/surveys.ts';
import { readJson, requireUser } from '#lib/server/http.ts';
import { surveyDataSchema } from '#lib/survey/schema.ts';
import type { RequestHandler } from './$types';

const patchSchema = z.object({
	data: surveyDataSchema.optional(),
	status: z.enum(['draft', 'open', 'closed']).optional()
});

/** Editor autosave and status changes. */
export const PUT: RequestHandler = async ({ locals, params, request }) => {
	const user = requireUser(locals);
	const row = getOwnedSurvey(user.id, params.id);
	const patch = await readJson(request, patchSchema);
	const updatedAt = updateSurvey(row.id, patch);
	return json({ ok: true, status: patch.status ?? row.status, updatedAt });
};
