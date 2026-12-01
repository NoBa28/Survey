// Data model of a survey. Zod checks everything the editor saves and drops unknown fields.
// The TypeScript types are derived from it.
import { z } from 'zod';
import { isCalendarDate, settingsProblem } from './logic';

const id = z.string().regex(/^[\w-]{1,40}$/, 'Ungültige ID');
const isoDate = z.string().refine(isCalendarDate, 'Ungültiges Datum (JJJJ-MM-TT)');
const optInt = (min: number, max: number) => z.number().int().min(min).max(max).optional();

export const optionSchema = z.object({ id, label: z.string().max(1000) });
const options = z.array(optionSchema).min(1).max(300);

const base = {
	id,
	title: z.string().max(2000),
	description: z.string().max(10_000).optional(),
	required: z.boolean().optional()
};
const textLimits = { minLength: optInt(0, 10_000), maxLength: optInt(1, 10_000) };

export const questionSchema = z.discriminatedUnion('type', [
	z.object({ ...base, type: z.literal('text'), ...textLimits }),
	z.object({ ...base, type: z.literal('paragraph'), ...textLimits }),
	z.object({ ...base, type: z.literal('choice'), options, allowOther: z.boolean().optional() }),
	z.object({ ...base, type: z.literal('dropdown'), options, allowOther: z.boolean().optional() }),
	z.object({
		...base,
		type: z.literal('checkbox'),
		options,
		allowOther: z.boolean().optional(),
		minSelect: optInt(0, 300),
		maxSelect: optInt(0, 300)
	}),
	z.object({ ...base, type: z.literal('ranking'), options }),
	z.object({ ...base, type: z.literal('rating'), max: optInt(3, 10) }),
	z.object({
		...base,
		type: z.literal('scale'),
		min: z.union([z.literal(0), z.literal(1)]).optional(),
		max: optInt(2, 10),
		minLabel: z.string().max(200).optional(),
		maxLabel: z.string().max(200).optional()
	}),
	z.object({ ...base, type: z.literal('matrix'), rows: options, columns: options }),
	z.object({
		...base,
		type: z.literal('number'),
		min: z.number().nullable().optional(),
		max: z.number().nullable().optional(),
		integer: z.boolean().optional()
	}),
	z.object({ ...base, type: z.literal('email') }),
	z.object({
		...base,
		type: z.literal('date'),
		minDate: isoDate.optional(),
		maxDate: isoDate.optional()
	}),
	z.object({ ...base, type: z.literal('statement') }),
	z.object({ ...base, type: z.literal('section') })
]);

export const surveyDataSchema = z
	.object({
		title: z.string().max(300),
		description: z.string().max(10_000).optional(),
		questions: z.array(questionSchema).max(1000)
	})
	.superRefine((d, ctx) => {
		const seen = new Set<string>();
		for (const q of d.questions) {
			if (seen.has(q.id)) ctx.addIssue({ code: 'custom', message: `Doppelte Fragen-ID ${q.id}` });
			seen.add(q.id);
			const problem = settingsProblem(q);
			if (problem) ctx.addIssue({ code: 'custom', message: `${q.title || 'Frage'}: ${problem}` });
		}
	});

export type Option = z.infer<typeof optionSchema>;
export type Question = z.infer<typeof questionSchema>;
export type QuestionType = Question['type'];
export type QuestionOf<T extends QuestionType> = Extract<Question, { type: T }>;
export type SurveyData = z.infer<typeof surveyDataSchema>;
export type SurveyStatus = 'draft' | 'open' | 'closed';

/** Answer values per question type. The text for «other» is stored under `<questionId>__other__`. */
export type AnswerValue = string | number | string[] | Record<string, string>;
export type Answers = Record<string, AnswerValue>;

export interface StoredResponse {
	id: number;
	createdAt: number;
	answers: Answers;
}

export const answersSchema = z.record(
	z.string().max(60),
	z.union([
		z.string().max(10_000),
		z.number(),
		z.array(z.string().max(60)).max(300),
		z.record(z.string().max(60), z.string().max(60))
	])
);

export const submissionSchema = z.object({
	answers: answersSchema,
	website: z.string().optional() // honeypot against spam bots
});
