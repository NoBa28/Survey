import { describe, expect, it } from 'vitest';
import type { InputQuestion } from './logic';
import type { StoredResponse, SurveyData } from './schema';
import { buildCsv, median, questionStats } from './stats';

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
			others: ['X']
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
				rows: [{ id: 'r', label: 'Zeile' }],
				columns: [{ id: 'c', label: 'Gut' }]
			}
		]
	};

	it('has a BOM, semicolons and one column per matrix row', () => {
		const csv = buildCsv(data, [resp({ q1: 'Anna; "B"', m: { r: 'c' } })]);
		expect(csv.startsWith('﻿')).toBe(true);
		const [header, row] = csv.slice(1).split('\r\n');
		expect(header).toBe('ID;Eingegangen;Name;M [Zeile]');
		expect(row).toContain('"Anna; ""B"""');
		expect(row.endsWith(';Gut')).toBe(true);
	});

	it('defuses formulas (Excel injection)', () => {
		const csv = buildCsv(data, [resp({ q1: '=HYPERLINK("x")' })]);
		expect(csv).toContain(`'=HYPERLINK`);
	});
});
