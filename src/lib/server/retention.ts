// Automatic deletion (data minimisation): old surveys with their answers, and expired sessions.
import { lt } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './db/schema.ts';

const DAY = 86_400_000;

/** Point in time at which a survey is deleted automatically. */
export const deletionDate = (createdAt: number, retentionDays: number) =>
	createdAt + retentionDays * DAY;

export function purgeExpired(
	database: BetterSQLite3Database<typeof schema>,
	retentionDays: number,
	now = Date.now()
) {
	const cutoff = now - retentionDays * DAY;
	return database.transaction((tx) => ({
		// answers are deleted along with it through ON DELETE CASCADE
		surveys: tx.delete(schema.survey).where(lt(schema.survey.createdAt, cutoff)).run().changes,
		sessions: tx
			.delete(schema.session)
			.where(lt(schema.session.expiresAt, new Date(now)))
			.run().changes,
		verifications: tx
			.delete(schema.verification)
			.where(lt(schema.verification.expiresAt, new Date(now)))
			.run().changes
	}));
}
