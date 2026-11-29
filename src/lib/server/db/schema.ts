import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { Answers, SurveyData, SurveyStatus } from '#lib/survey/schema.ts';
import { user } from './auth.schema';

export const survey = sqliteTable(
	'survey',
	{
		id: text('id').primaryKey(),
		ownerId: text('owner_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		status: text('status').$type<SurveyStatus>().notNull().default('draft'),
		data: text('data', { mode: 'json' }).$type<SurveyData>().notNull(),
		createdAt: integer('created_at', { mode: 'number' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'number' }).notNull()
	},
	(t) => [index('survey_owner_idx').on(t.ownerId, t.updatedAt)]
);

export const response = sqliteTable(
	'response',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		surveyId: text('survey_id')
			.notNull()
			.references(() => survey.id, { onDelete: 'cascade' }),
		answers: text('answers', { mode: 'json' }).$type<Answers>().notNull(),
		createdAt: integer('created_at', { mode: 'number' }).notNull()
	},
	(t) => [index('response_survey_idx').on(t.surveyId, t.createdAt)]
);

export * from './auth.schema';
