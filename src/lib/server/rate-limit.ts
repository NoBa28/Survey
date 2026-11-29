import { error } from '@sveltejs/kit';

// Simple in-memory rate limit (sliding window). Enough for a single instance.
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): void {
	const now = Date.now();
	const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
	if (hits.length >= limit) error(429, 'Zu viele Anfragen. Bitte später erneut versuchen.');
	hits.push(now);
	buckets.set(key, hits);
	if (buckets.size > 50_000) {
		for (const [k, v] of buckets) if (!v.some((t) => now - t < 3_600_000)) buckets.delete(k);
	}
}
