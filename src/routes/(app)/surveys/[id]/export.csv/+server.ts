import { getOwnedSurvey, listResponses } from '#lib/server/surveys.ts';
import { requireUser } from '#lib/server/http.ts';
import { buildCsv } from '#lib/survey/stats.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals, params }) => {
	const row = getOwnedSurvey(requireUser(locals).id, params.id);
	const name =
		(row.data.title || 'umfrage')
			.replace(/[^\p{L}\p{N} _-]+/gu, '')
			.trim()
			.replace(/\s+/g, '_')
			.slice(0, 60) || 'umfrage';
	return new Response(buildCsv(row.data, listResponses(row.id)), {
		headers: {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': `attachment; filename="antworten.csv"; filename*=UTF-8''${encodeURIComponent(name)}.csv`
		}
	});
};
