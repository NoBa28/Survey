import { describe, expect, it } from 'vitest';
import {
	OTHER,
	buildPages,
	checkSubmission,
	formatIsoDate,
	isCalendarDate,
	settingsProblem,
	validateAnswer,
	type InputQuestion
} from './logic';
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
			{ id: 's1', type: 'section', title: 'Page 2' },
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

describe('Dates', () => {
	it('accepts real days only', () => {
		expect(isCalendarDate('2024-02-29')).toBe(true);
		expect(isCalendarDate('2023-02-29')).toBe(false);
		expect(isCalendarDate('2024-04-31')).toBe(false);
		expect(isCalendarDate('2024-13-01')).toBe(false);
		expect(isCalendarDate('24-01-01')).toBe(false);
	});

	it('keeps answers within the range of the question', () => {
		const plain: InputQuestion = { id: 'd', type: 'date', title: '' };
		expect(validateAnswer(plain, '2024-03-05')).toBeNull();
		expect(validateAnswer(plain, '0024-03-05')).toBe('Frühestens 01.01.1900.');
		expect(validateAnswer(plain, '2101-01-01')).toBe('Spätestens 31.12.2100.');

		const own: InputQuestion = {
			id: 'd',
			type: 'date',
			title: '',
			minDate: '2026-01-01',
			maxDate: '2026-12-31'
		};
		expect(validateAnswer(own, '2026-06-15')).toBeNull();
		expect(validateAnswer(own, '2025-12-31')).toBe('Frühestens 01.01.2026.');
		expect(validateAnswer(own, '2027-01-01')).toBe('Spätestens 31.12.2026.');
		expect(validateAnswer({ ...own, minDate: '1850-01-01' }, '1850-01-01')).toBeNull();
	});

	it('formats as TT.MM.JJJJ', () => {
		expect(formatIsoDate('2024-03-05')).toBe('05.03.2024');
		expect(formatIsoDate('kein Datum')).toBe('kein Datum');
	});
});

describe('Contradicting settings', () => {
	const cb = (extra: object): Question => ({
		id: 'c',
		type: 'checkbox',
		title: 'C',
		options: [
			{ id: 'a', label: 'A' },
			{ id: 'b', label: 'B' }
		],
		...extra
	});

	it('detects them', () => {
		expect(settingsProblem(cb({ minSelect: 2, maxSelect: 1 }))).not.toBeNull();
		expect(settingsProblem(cb({ minSelect: 3 }))).not.toBeNull();
		expect(settingsProblem(cb({ minSelect: 3, allowOther: true }))).toBeNull();
		expect(
			settingsProblem({ id: 't', type: 'text', title: '', minLength: 10, maxLength: 5 })
		).not.toBeNull();
		expect(settingsProblem({ id: 'n', type: 'number', title: '', min: 5, max: 1 })).not.toBeNull();
		expect(
			settingsProblem({ id: 'n', type: 'number', title: '', min: 1.2, max: 1.8, integer: true })
		).not.toBeNull();
		expect(settingsProblem({ id: 'n', type: 'number', title: '', min: 1, max: 5 })).toBeNull();
		expect(
			settingsProblem({
				id: 'd',
				type: 'date',
				title: '',
				minDate: '2026-02-01',
				maxDate: '2026-01-01'
			})
		).not.toBeNull();
		// only an earliest date, but after the default latest date
		expect(
			settingsProblem({ id: 'd', type: 'date', title: '', minDate: '2200-01-01' })
		).not.toBeNull();
	});

	it('the schema accepts only real dates as limits', () => {
		const q = (minDate: string) => ({
			title: 'x',
			questions: [{ id: 'd', type: 'date', title: '', minDate }]
		});
		expect(surveyDataSchema.safeParse(q('2026-01-01')).success).toBe(true);
		expect(surveyDataSchema.safeParse(q('2026-02-30')).success).toBe(false);
		expect(surveyDataSchema.safeParse(q('01.01.2026')).success).toBe(false);
	});

	it('the schema refuses to save them', () => {
		expect(
			surveyDataSchema.safeParse({ title: 'x', questions: [cb({ minSelect: 2, maxSelect: 1 })] })
				.success
		).toBe(false);
	});
});
