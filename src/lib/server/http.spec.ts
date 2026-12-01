import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from './http.ts';

const origin = 'https://survey.example.com';
const go = (next: string | null) => safeRedirectPath(next, origin, '/surveys');

describe('safeRedirectPath', () => {
	it('keeps paths on this site', () => {
		expect(go('/surveys/abc/results?x=1#top')).toBe('/surveys/abc/results?x=1#top');
	});

	it('falls back for other sites and tricks', () => {
		for (const bad of [
			null,
			'',
			'surveys',
			'//evil.com',
			'/\\evil.com',
			'/\\/evil.com',
			'https://evil.com',
			'/%5Cevil.com'
		]) {
			const r = go(bad);
			expect(r === '/surveys' || r.startsWith('/'), String(bad)).toBe(true);
			expect(new URL(r, origin).origin).toBe(origin);
		}
		expect(go('/\\evil.com')).toBe('/surveys');
		expect(go('//evil.com')).toBe('/surveys');
	});
});
