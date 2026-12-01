import { error } from '@sveltejs/kit';
import type { z } from 'zod';

const MAX_BODY = 1024 * 1024;

/** Reads JSON (only with a matching Content-Type – an extra guard against CSRF) and validates it with Zod. */
export async function readJson<T extends z.ZodType>(
	request: Request,
	schema: T
): Promise<z.infer<T>> {
	if (!request.headers.get('content-type')?.startsWith('application/json'))
		error(415, 'JSON erwartet.');
	const text = await request.text();
	if (text.length > MAX_BODY) error(413, 'Anfrage zu gross.');
	let body: unknown;
	try {
		body = JSON.parse(text);
	} catch {
		error(400, 'Ungültiges JSON.');
	}
	const parsed = schema.safeParse(body);
	if (!parsed.success) {
		const issue = parsed.error.issues[0];
		error(400, `Ungültige Daten (${issue.path.join('.') || 'Wurzel'}): ${issue.message}`);
	}
	return parsed.data;
}

export function requireUser(locals: App.Locals) {
	if (!locals.user) error(401, 'Bitte anmelden.');
	return locals.user;
}

/** Returns `next` if it is a path on this site, otherwise `fallback` (no open redirect). */
export function safeRedirectPath(next: string | null, origin: string, fallback: string): string {
	if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\'))
		return fallback;
	try {
		const target = new URL(next, origin);
		return target.origin === origin ? target.pathname + target.search + target.hash : fallback;
	} catch {
		return fallback;
	}
}
