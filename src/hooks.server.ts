import { sequence, type Handle, type ServerInit } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { PROXY_IP_HEADER, PROXY_SECRET, SURVEY_RETENTION_DAYS } from '$app/env/private';
import { PROXY_SECRET_HEADER, VERIFIED_IP_HEADER, resolveClientIp } from '#lib/server/client-ip.ts';
import { db } from '#lib/server/db/index.ts';
import { purgeExpired } from '#lib/server/retention.ts';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { auth } from '#lib/server/auth.ts';

/**
 * Determine the real client IP (the proxy header is trusted only with a valid secret) and
 * pass it on to Better Auth. Values of the internal header sent from outside are discarded.
 */
const handleClientIp: Handle = ({ event, resolve }) => {
	const headers = event.request.headers;
	const ip = resolveClientIp(headers, event.getClientAddress(), {
		ipHeader: PROXY_IP_HEADER,
		secret: PROXY_SECRET
	});
	event.locals.clientIp = ip;
	headers.set(VERIFIED_IP_HEADER, ip);
	headers.delete(PROXY_SECRET_HEADER); // do not pass the secret further through the app
	return resolve(event);
};

const handleAuth: Handle = async ({ event, resolve }) => {
	const session = await auth.api.getSession({ headers: event.request.headers });
	if (session) {
		event.locals.session = session.session;
		event.locals.user = session.user;
	}
	return svelteKitHandler({ event, resolve, auth, building });
};

/** Additional security headers. The CSP itself is configured in vite.config.ts. */
const securityHeaders: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	try {
		response.headers.set('X-Content-Type-Options', 'nosniff');
		response.headers.set('Referrer-Policy', 'same-origin');
		// No page may be embedded in other websites (clickjacking protection).
		response.headers.append('Content-Security-Policy', "frame-ancestors 'none'");
		if (event.url.pathname.startsWith('/api/') || event.url.pathname.includes('/export.')) {
			response.headers.set('Cache-Control', 'no-store');
		}
	} catch {
		// immutable headers (e.g. passed-through responses) – ignore
	}
	return response;
};

export const handle: Handle = sequence(securityHeaders, handleClientIp, handleAuth);

/** At startup and then hourly: delete expired surveys and sessions. */
export const init: ServerInit = () => {
	if (building) return;
	if (PROXY_IP_HEADER && !PROXY_SECRET) {
		console.warn(
			`[security] PROXY_IP_HEADER is set but PROXY_SECRET is not: the header ${PROXY_IP_HEADER} is trusted without verification.`
		);
	}
	const run = () => {
		try {
			const r = purgeExpired(db, SURVEY_RETENTION_DAYS);
			if (r.surveys)
				console.log(`[cleanup] deleted ${r.surveys} survey(s) after ${SURVEY_RETENTION_DAYS} days`);
		} catch (e) {
			console.error('[cleanup] failed:', e);
		}
	};
	run();
	const g = globalThis as { __purgeTimer?: ReturnType<typeof setInterval> };
	if (g.__purgeTimer) clearInterval(g.__purgeTimer); // dev restarts: no duplicate timers
	g.__purgeTimer = setInterval(run, 60 * 60 * 1000);
	g.__purgeTimer.unref();
};
