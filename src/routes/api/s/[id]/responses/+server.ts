import { error, json } from '@sveltejs/kit';
import { getSurvey, insertResponse } from '#lib/server/surveys.ts';
import { readJson } from '#lib/server/http.ts';
import { rateLimit } from '#lib/server/rate-limit.ts';
import { checkSubmission } from '#lib/survey/logic.ts';
import { submissionSchema } from '#lib/survey/schema.ts';
import type { RequestHandler } from './$types';

/** Submit an answer (no account needed). Everything is checked again on the server. */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	rateLimit('submit:' + locals.clientIp, 30, 600_000);
	const row = getSurvey(params.id);
	if (!row || row.status === 'draft') error(404, 'Umfrage nicht gefunden.');
	if (row.status === 'closed') error(403, 'Diese Umfrage nimmt keine Antworten mehr entgegen.');

	const body = await readJson(request, submissionSchema);
	if (body.website) return json({ ok: true }); // honeypot: bots get a fake confirmation

	const checked = checkSubmission(row.data.questions, body.answers);
	if (!checked.ok) error(400, { message: checked.error, questionId: checked.questionId });

	insertResponse(row.id, checked.answers);
	return json({ ok: true });
};
