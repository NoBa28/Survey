import { error } from '@sveltejs/kit';
import { getSurvey } from '#lib/server/surveys.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals, url }) => {
	const row = getSurvey(params.id);
	const isOwner = !!row && row.ownerId === locals.user?.id;
	if (!row || (row.status === 'draft' && !isOwner)) error(404, 'Umfrage nicht gefunden.');
	return {
		id: row.id,
		survey: row.data,
		closed: row.status === 'closed',
		draft: row.status === 'draft',
		isOwner,
		preview: isOwner && url.searchParams.has('preview')
	};
};
