import { describe, expect, it } from 'vitest';
import type { InputQuestion } from './logic';
import type { StoredResponse, SurveyData } from './schema';
import {
	buildCsv,
	formatAnswer,
	guessNameQuestion,
	median,
	questionStats,
	respondentLabel,
	respondentName
} from './stats';

const resp = (
	answers: StoredResponse['answers'],
	id = 1,
	createdAt = Date.UTC(2026, 10, 1)
): StoredResponse => ({
	id,
	createdAt,
	answers
});

describe('questionStats', () => {
	it('counts options and «other»', () => {
		const q: InputQuestion = {
			id: 'q',
			type: 'checkbox',
			title: 'Q',
			allowOther: true,
			options: [
				{ id: 'a', label: 'A' },
				{ id: 'b', label: 'B' }
			]
		};
		const s = questionStats(q, [
			resp({ q: ['a', 'b'] }),
			resp({ q: ['a', '__other__'], q__other__: 'X' }),
			resp({})
		]);
		expect(s).toMatchObject({
			kind: 'options',
			n: 2,
			bars: [
				{ label: 'A', n: 2 },
				{ label: 'B', n: 1 },
				{ label: 'Sonstiges', n: 1 }
			],
			others: [{ r: 1, text: 'X' }]
		});
	});

	it('computes the NPS', () => {
		const q: InputQuestion = { id: 'q', type: 'scale', title: 'NPS', min: 0, max: 10 };
		const s = questionStats(
			q,
			[10, 9, 8, 3].map((v) => resp({ q: v }))
		);
		expect(s.kind === 'numeric-scale' && s.nps).toEqual({
			score: 25,
			promoters: 2,
			passives: 1,
			detractors: 1
		});
	});

	it('sorts rankings by average rank', () => {
		const q: InputQuestion = {
			id: 'q',
			type: 'ranking',
			title: 'R',
			options: [
				{ id: 'a', label: 'A' },
				{ id: 'b', label: 'B' }
			]
		};
		const s = questionStats(q, [resp({ q: ['b', 'a'] }), resp({ q: ['b', 'a'] })]);
		expect(s.kind === 'ranking' && s.rows.map((r) => r.label)).toEqual(['B', 'A']);
	});

	it('keeps the response of every text answer, skipping empty ones', () => {
		const q: InputQuestion = { id: 'q', type: 'paragraph', title: 'Feedback' };
		const s = questionStats(q, [resp({ q: 'gut' }), resp({}), resp({ q: '' }), resp({ q: 'ok' })]);
		expect(s).toMatchObject({
			kind: 'text',
			n: 2,
			values: [
				{ r: 0, text: 'gut' },
				{ r: 3, text: 'ok' }
			]
		});
	});

	it('keeps the response of every number answer', () => {
		const q: InputQuestion = { id: 'q', type: 'number', title: 'Alter' };
		const s = questionStats(q, [resp({ q: 40 }), resp({}), resp({ q: 7 })]);
		expect(s).toMatchObject({
			kind: 'number',
			min: 7,
			max: 40,
			values: [
				{ r: 0, text: '40' },
				{ r: 2, text: '7' }
			]
		});
	});
});

describe('respondents', () => {
	const name: InputQuestion = { id: 'n', type: 'text', title: 'Ihr Vorname' };
	const mail: InputQuestion = { id: 'e', type: 'email', title: 'E-Mail' };
	const other: InputQuestion = { id: 'x', type: 'text', title: 'Wohnort' };

	it('guesses the name question, otherwise the email question', () => {
		expect(guessNameQuestion([other, mail, name])).toBe(name);
		expect(guessNameQuestion([other, mail])).toBe(mail);
		expect(guessNameQuestion([other])).toBeUndefined();
	});

	it('labels a response by its answer, falling back to its number', () => {
		expect(respondentLabel(name, resp({ n: '  Anna\n Muster ' }), 0)).toBe('Anna Muster');
		expect(respondentLabel(name, resp({ n: '' }, 47), 1)).toBe('Antwort 2 · #47');
		expect(respondentLabel(name, resp({}, 48), 2)).toBe('Antwort 3 · #48');
		expect(respondentLabel(undefined, resp({ n: 'Anna' }, 49), 3)).toBe('Antwort 4 · #49');
		expect(respondentName(name, resp({ n: ' ' }))).toBeNull();
	});
});

it('median', () => {
	expect(median([1, 2, 3])).toBe(2);
	expect(median([1, 2, 3, 4])).toBe(2.5);
});

describe('CSV export', () => {
	const data: SurveyData = {
		title: 'T',
		questions: [
			{ id: 'q1', type: 'text', title: 'Name' },
			{
				id: 'm',
				type: 'matrix',
				title: 'M',
				rows: [{ id: 'r', label: 'Row' }],
				columns: [{ id: 'c', label: 'Gut' }]
			}
		]
	};

	it('has a BOM, semicolons and one column per matrix row', () => {
		const csv = buildCsv(data, [resp({ q1: 'Anna; "B"', m: { r: 'c' } })]);
		expect(csv.startsWith('﻿')).toBe(true);
		const [header, row] = csv.slice(1).split('\r\n');
		expect(header).toBe('ID;Eingegangen;Name;M [Row]');
		expect(row).toContain('"Anna; ""B"""');
		expect(row.endsWith(';Gut')).toBe(true);
	});

	it('defuses formulas (Excel injection)', () => {
		const csv = buildCsv(data, [resp({ q1: '=HYPERLINK("x")' })]);
		expect(csv).toContain(`'=HYPERLINK`);
	});

	it('writes numeric answers as numbers, also negative ones', () => {
		const withNumber: SurveyData = {
			title: 'T',
			questions: [{ id: 'n', type: 'number', title: 'Zahl' }]
		};
		const csv = buildCsv(withNumber, [resp({ n: -5 })]);
		const row = csv.slice(1).split('\r\n')[1];
		expect(row.endsWith(';-5')).toBe(true);
	});

	it('keeps dates as JJJJ-MM-TT in the CSV, but shows TT.MM.JJJJ elsewhere', () => {
		const withDate: SurveyData = {
			title: 'T',
			questions: [{ id: 'd', type: 'date', title: 'Datum' }]
		};
		const q = withDate.questions[0] as InputQuestion;
		const csv = buildCsv(withDate, [resp({ d: '2024-03-05' })]);
		expect(csv.slice(1).split('\r\n')[1].endsWith(';2024-03-05')).toBe(true);
		expect(formatAnswer(q, { d: '2024-03-05' })).toBe('05.03.2024');
		const s = questionStats(q, [resp({ d: '2024-03-05' }), resp({ d: '2023-12-24' })]);
		expect(s).toMatchObject({
			kind: 'text',
			n: 2,
			values: [
				{ r: 1, text: '24.12.2023' },
				{ r: 0, text: '05.03.2024' }
			]
		});
	});

	it('still defuses text that starts with a minus', () => {
		const csv = buildCsv(data, [resp({ q1: '-1+2' })]);
		expect(csv).toContain(`'-1+2`);
	});
});
