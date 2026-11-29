// Data access for surveys and answers. Every function that takes `ownerId` checks ownership.
import { error } from '@sveltejs/kit';
import { and, asc, count, desc, eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { db } from './db/index.ts';
import { response, survey } from './db/schema.ts';
import { isInput } from '#lib/survey/logic.ts';
import type { Answers, StoredResponse, SurveyData, SurveyStatus } from '#lib/survey/schema.ts';

export type SurveyRow = typeof survey.$inferSelect;

const newId = () => randomBytes(6).toString('base64url').replace(/[-_]/g, 'x');

export function listSurveys(ownerId: string) {
	const counts = db
		.select({ surveyId: response.surveyId, n: count().as('n') })
		.from(response)
		.groupBy(response.surveyId)
		.as('counts');
	return db
		.select({ s: survey, n: counts.n })
		.from(survey)
		.leftJoin(counts, eq(counts.surveyId, survey.id))
		.where(eq(survey.ownerId, ownerId))
		.orderBy(desc(survey.updatedAt))
		.all()
		.map(({ s, n }) => ({
			id: s.id,
			status: s.status,
			title: s.data.title,
			createdAt: s.createdAt,
			updatedAt: s.updatedAt,
			responses: n ?? 0,
			questionCount: s.data.questions.filter(isInput).length
		}));
}

export function createSurvey(ownerId: string, data: SurveyData): string {
	const id = newId();
	const now = Date.now();
	db.insert(survey)
		.values({ id, ownerId, status: 'draft', data, createdAt: now, updatedAt: now })
		.run();
	return id;
}

export function getSurvey(id: string): SurveyRow | undefined {
	return db.select().from(survey).where(eq(survey.id, id)).get();
}

export function getOwnedSurvey(ownerId: string, id: string): SurveyRow {
	const row = getSurvey(id);
	if (!row || row.ownerId !== ownerId) error(404, 'Umfrage nicht gefunden.');
	return row;
}

export function updateSurvey(
	id: string,
	patch: { data?: SurveyData; status?: SurveyStatus }
): number {
	const updatedAt = Date.now();
	db.update(survey)
		.set({ ...patch, updatedAt })
		.where(eq(survey.id, id))
		.run();
	return updatedAt;
}

export function deleteSurvey(id: string): void {
	db.delete(survey).where(eq(survey.id, id)).run();
}

export function countResponses(surveyId: string): number {
	return (
		db.select({ n: count() }).from(response).where(eq(response.surveyId, surveyId)).get()?.n ?? 0
	);
}

export function listResponses(surveyId: string): StoredResponse[] {
	return db
		.select({ id: response.id, createdAt: response.createdAt, answers: response.answers })
		.from(response)
		.where(eq(response.surveyId, surveyId))
		.orderBy(asc(response.createdAt), asc(response.id))
		.all();
}

export function insertResponse(surveyId: string, answers: Answers): void {
	db.insert(response).values({ surveyId, answers, createdAt: Date.now() }).run();
}

export function deleteResponse(surveyId: string, id: number): void {
	db.delete(response)
		.where(and(eq(response.surveyId, surveyId), eq(response.id, id)))
		.run();
}

export function deleteAllResponses(surveyId: string): void {
	db.delete(response).where(eq(response.surveyId, surveyId)).run();
}
