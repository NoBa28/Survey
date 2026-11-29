import { describe, expect, it } from 'vitest';
import { resolveClientIp, secretMatches } from './client-ip.ts';

const SECRET = 'a'.repeat(40);
const socket = '192.0.2.10'; // e.g. the SWAG container or another container in the network
const h = (init: Record<string, string>) => new Headers(init);

describe('resolveClientIp', () => {
	it('without a configured header: always the connection address', () => {
		expect(resolveClientIp(h({ 'x-real-ip': '1.2.3.4' }), socket, {})).toBe(socket);
	});

	it('with a valid secret: IP from the proxy header', () => {
		const headers = h({ 'x-real-ip': '203.0.113.7', 'x-proxy-secret': SECRET });
		expect(resolveClientIp(headers, socket, { ipHeader: 'x-real-ip', secret: SECRET })).toBe(
			'203.0.113.7'
		);
	});

	it('without or with a wrong secret: a faked IP is ignored', () => {
		const cfg = { ipHeader: 'x-real-ip', secret: SECRET };
		expect(resolveClientIp(h({ 'x-real-ip': '6.6.6.6' }), socket, cfg)).toBe(socket);
		expect(
			resolveClientIp(h({ 'x-real-ip': '6.6.6.6', 'x-proxy-secret': 'falsch' }), socket, cfg)
		).toBe(socket);
		expect(
			resolveClientIp(h({ 'x-real-ip': '6.6.6.6', 'x-proxy-secret': 'b'.repeat(40) }), socket, cfg)
		).toBe(socket);
	});

	it('takes the first of several addresses and falls back if the header is empty', () => {
		const cfg = { ipHeader: 'x-forwarded-for', secret: SECRET };
		expect(
			resolveClientIp(
				h({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1', 'x-proxy-secret': SECRET }),
				socket,
				cfg
			)
		).toBe('9.9.9.9');
		expect(resolveClientIp(h({ 'x-proxy-secret': SECRET }), socket, cfg)).toBe(socket);
	});
});

it('secretMatches compares exactly', () => {
	expect(secretMatches(SECRET, SECRET)).toBe(true);
	expect(secretMatches(SECRET.slice(1), SECRET)).toBe(false);
	expect(secretMatches(null, SECRET)).toBe(false);
});
