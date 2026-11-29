import { describe, expect, it } from 'vitest';
import { OTHER, buildPages, checkSubmission, validateAnswer, type InputQuestion } from './logic';
import { surveyDataSchema, type Question } from './schema';
import { blankSurvey } from './templates';

const opts = [
	{ id: 'a', label: 'A' },
	{ id: 'b', label: 'B' }
];
const q = (x: Partial<InputQuestion> & Pick<InputQuestion, 'type'>) =>
	({ id: 'x', title: 'T', ...x }) as InputQuestion;

describe('Pages', () => {
	it('splits into pages at each section', () => {
		const questions: Question[] = [
			{ id: 'q1', type: 'text', title: 'A' },
			{ id: 's1', type: 'section', title: 'Seite 2' },
			{ id: 'q2', type: 'text', title: 'B' }
		];
		expect(buildPages(questions).map((p) => p.items.map((i) => i.id))).toEqual([['q1'], ['q2']]);
	});

	it('has no empty first page when the survey starts with a section', () => {
		const questions: Question[] = [
			{ id: 's1', type: 'section', title: 'Start' },
			{ id: 'q1', type: 'text', title: 'A' }
		];
		expect(buildPages(questions)).toHaveLength(1);
	});
});

describe('Validation', () => {
	it('required fields', () => {
		expect(validateAnswer(q({ type: 'text', required: true }), undefined)).toMatch(/erforderlich/);
		expect(validateAnswer(q({ type: 'text', required: true }), '   ')).toMatch(/erforderlich/);
		expect(validateAnswer(q({ type: 'text' }), undefined)).toBeNull();
	});

	it('email, number, date', () => {
		expect(validateAnswer(q({ type: 'email' }), 'kein-mail')).not.toBeNull();
		expect(validateAnswer(q({ type: 'email' }), 'a@b.ch')).toBeNull();
		expect(validateAnswer(q({ type: 'number', min: 1, max: 5 }), 7)).toMatch(/Höchstens/);
		expect(validateAnswer(q({ type: 'number', integer: true }), 1.5)).toMatch(/ganze/);
		expect(validateAnswer(q({ type: 'date' }), '2026-02-30x')).not.toBeNull();
		expect(validateAnswer(q({ type: 'date' }), '2026-11-29')).toBeNull();
	});

	it('choices including «other» and min/max', () => {
		expect(validateAnswer(q({ type: 'choice', options: opts }), 'zz')).toMatch(/Ungültige/);
		expect(validateAnswer(q({ type: 'choice', options: opts }), OTHER)).toMatch(/Ungültige/);
		expect(
			validateAnswer(q({ type: 'choice', options: opts, allowOther: true }), OTHER, {})
		).toMatch(/Sonstiges/);
		expect(
			validateAnswer(q({ type: 'choice', options: opts, allowOther: true }), OTHER, {
				x__other__: 'Text'
			})
		).toBeNull();
		expect(validateAnswer(q({ type: 'checkbox', options: opts, minSelect: 2 }), ['a'])).toMatch(
			/mindestens 2/
		);
		expect(validateAnswer(q({ type: 'checkbox', options: opts }), ['a', 'a'])).not.toBeNull();
	});

	it('scale, rating, ranking, matrix', () => {
		expect(validateAnswer(q({ type: 'scale', min: 0, max: 10 }), 0)).toBeNull();
		expect(validateAnswer(q({ type: 'scale', min: 0, max: 10 }), 11)).not.toBeNull();
		expect(validateAnswer(q({ type: 'rating', max: 5 }), 6)).not.toBeNull();
		expect(validateAnswer(q({ type: 'ranking', options: opts }), ['b', 'a'])).toBeNull();
		expect(validateAnswer(q({ type: 'ranking', options: opts }), ['a'])).not.toBeNull();
		const matrix = q({
			type: 'matrix',
			required: true,
			rows: [
				{ id: 'r1', label: 'R1' },
				{ id: 'r2', label: 'R2' }
			],
			columns: [{ id: 'c', label: 'C' }]
		});
		expect(validateAnswer(matrix, { r1: 'c' })).toMatch(/jede Zeile/);
		expect(validateAnswer(matrix, { r1: 'c', r2: 'c' })).toBeNull();
		expect(validateAnswer(matrix, { r1: 'c', r2: 'fremd' })).not.toBeNull();
	});
});

describe('checkSubmission (server-side check)', () => {
	const questions: Question[] = [
		{ id: 'q1', type: 'choice', title: 'Farbe', required: true, options: opts, allowOther: true },
		{ id: 'hinweis', type: 'statement', title: 'Info' },
		{ id: 'q2', type: 'text', title: 'Name' }
	];

	it('reports a missing required answer with the question ID', () => {
		expect(checkSubmission(questions, { q2: 'Anna' })).toMatchObject({
			ok: false,
			questionId: 'q1'
		});
	});

	it('stores only answers to real questions (unknown keys are dropped)', () => {
		const r = checkSubmission(questions, { q1: OTHER, q1__other__: ' Grün ', fremd: 'x' });
		expect(r.ok && r.answers).toEqual({ q1: OTHER, q1__other__: 'Grün' });
	});
});

describe('Schema', () => {
	it('a new survey is valid', () => {
		expect(surveyDataSchema.safeParse(blankSurvey()).success).toBe(true);
	});

	it('rejects duplicate question IDs and unknown types', () => {
		const dup = {
			title: 'x',
			questions: [
				{ id: 'a', type: 'email', title: '' },
				{ id: 'a', type: 'date', title: '' }
			]
		};
		expect(surveyDataSchema.safeParse(dup).success).toBe(false);
		expect(
			surveyDataSchema.safeParse({
				title: 'x',
				questions: [{ id: 'a', type: 'script', title: '' }]
			}).success
		).toBe(false);
	});

	it('drops unknown fields', () => {
		const r = surveyDataSchema.parse({
			title: 'x',
			questions: [{ id: 'a', type: 'email', title: '', evil: '<script>' }]
		});
		expect(r.questions[0]).not.toHaveProperty('evil');
	});
});
