import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from './db/schema.ts';
import { deletionDate, purgeExpired } from './retention.ts';

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 31);

function setup() {
	const client = new Database(':memory:');
	client.pragma('foreign_keys = ON');
	const db = drizzle(client, { schema });
	migrate(db, { migrationsFolder: 'drizzle' });
	db.insert(schema.user).values({ id: 'u1', name: 'Test', email: 't@example.com' }).run();
	const addSurvey = (id: string, ageDays: number) => {
		const createdAt = now - ageDays * DAY;
		db.insert(schema.survey)
			.values({
				id,
				ownerId: 'u1',
				status: 'open',
				data: { title: id, questions: [] },
				createdAt,
				updatedAt: createdAt
			})
			.run();
		db.insert(schema.response).values({ surveyId: id, answers: {}, createdAt }).run();
	};
	addSurvey('alt', 31);
	addSurvey('grenze', 29.9);
	addSurvey('neu', 1);
	db.insert(schema.session)
		.values([
			{
				id: 's1',
				token: 'abgelaufen',
				userId: 'u1',
				expiresAt: new Date(now - DAY),
				updatedAt: new Date(now)
			},
			{
				id: 's2',
				token: 'gueltig',
				userId: 'u1',
				expiresAt: new Date(now + DAY),
				updatedAt: new Date(now)
			}
		])
		.run();
	return { db, client };
}

describe('Automatic deletion', () => {
	it('deletes surveys older than 30 days with their answers, newer ones stay', () => {
		const { db, client } = setup();
		const r = purgeExpired(db, 30, now);
		expect(r.surveys).toBe(1);
		const left = db
			.select({ id: schema.survey.id })
			.from(schema.survey)
			.all()
			.map((s) => s.id);
		expect(left.sort()).toEqual(['grenze', 'neu']);
		const responses = client.prepare('select survey_id from response').all() as {
			survey_id: string;
		}[];
		expect(responses.map((x) => x.survey_id).sort()).toEqual(['grenze', 'neu']);
	});

	it('deletes expired sessions, valid ones stay', () => {
		const { db } = setup();
		expect(purgeExpired(db, 30, now).sessions).toBe(1);
		expect(db.select({ t: schema.session.token }).from(schema.session).all()).toEqual([
			{ t: 'gueltig' }
		]);
	});

	it('computes the deletion date', () => {
		expect(deletionDate(now, 30)).toBe(now + 30 * DAY);
	});
});
