import { error } from '@sveltejs/kit';

// Simple in-memory rate limit (sliding window). Enough for a single instance.
const buckets = new Map<string, number[]>();

/** Records a hit and returns false if the limit for `key` is already reached. */
export function allow(key: string, limit: number, windowMs: number): boolean {
	const now = Date.now();
	const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
	if (hits.length >= limit) return false;
	hits.push(now);
	buckets.set(key, hits);
	if (buckets.size > 50_000) {
		for (const [k, v] of buckets) if (!v.some((t) => now - t < 3_600_000)) buckets.delete(k);
	}
	return true;
}

/** Like `allow`, but answers with a 429 error (for API endpoints). */
export function rateLimit(key: string, limit: number, windowMs: number): void {
	if (!allow(key, limit, windowMs)) error(429, 'Zu viele Anfragen. Bitte später erneut versuchen.');
}
