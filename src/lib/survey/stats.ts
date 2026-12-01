// Analysis: pure functions, so they are testable and run in the browser as well as on the server.
import { OTHER, formatIsoDate, isInput, otherKey, scaleRange, type InputQuestion } from './logic';
import type { Answers, AnswerValue, StoredResponse, SurveyData } from './schema';

export interface BarItem {
	label: string;
	n: number;
}

export type QuestionStats =
	| { kind: 'options'; n: number; bars: BarItem[]; others: string[]; multi: boolean }
	| { kind: 'numeric-scale'; n: number; avg: number; bars: BarItem[]; nps?: Nps; maxValue: number }
	| { kind: 'ranking'; n: number; rows: { label: string; avg: number }[] }
	| {
			kind: 'matrix';
			n: number;
			columns: string[];
			rows: { label: string; counts: number[]; total: number }[];
	  }
	| {
			kind: 'number';
			n: number;
			avg: number;
			median: number;
			min: number;
			max: number;
			values: number[];
	  }
	| { kind: 'text'; n: number; values: string[] };

/** Net Promoter Score – only for scales from 0 to 10. */
export interface Nps {
	score: number;
	promoters: number;
	passives: number;
	detractors: number;
}

const answered = (v: AnswerValue | undefined): v is AnswerValue =>
	v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);

export const share = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

export function median(sorted: number[]): number {
	if (!sorted.length) return NaN;
	const m = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
}

export function questionStats(q: InputQuestion, responses: StoredResponse[]): QuestionStats {
	const answers = responses.map((r) => r.answers);
	const vals = answers.map((a) => a[q.id]).filter(answered);
	const n = vals.length;

	switch (q.type) {
		case 'choice':
		case 'dropdown':
		case 'checkbox': {
			const counts = new Map(q.options.map((o) => [o.id, 0]));
			let other = 0;
			for (const v of vals) {
				for (const id of ([] as string[]).concat(v as string | string[])) {
					if (id === OTHER) other++;
					else if (counts.has(id)) counts.set(id, counts.get(id)! + 1);
				}
			}
			const bars = q.options.map((o) => ({ label: o.label, n: counts.get(o.id) ?? 0 }));
			if (q.allowOther || other) bars.push({ label: 'Sonstiges', n: other });
			const others = answers
				.map((a) => a[otherKey(q.id)])
				.filter((x): x is string => typeof x === 'string' && !!x);
			return { kind: 'options', n, bars, others, multi: q.type === 'checkbox' };
		}
		case 'rating':
		case 'scale': {
			const [min, max] = q.type === 'rating' ? [1, q.max ?? 5] : scaleRange(q);
			const nums = vals as number[];
			const bars: BarItem[] = [];
			for (let i = min; i <= max; i++) {
				bars.push({
					label: q.type === 'rating' ? `${i} ★` : String(i),
					n: nums.filter((v) => v === i).length
				});
			}
			const avg = n ? nums.reduce((a, b) => a + b, 0) / n : NaN;
			let nps: Nps | undefined;
			if (q.type === 'scale' && min === 0 && max === 10 && n) {
				const promoters = nums.filter((v) => v >= 9).length;
				const detractors = nums.filter((v) => v <= 6).length;
				nps = {
					score: Math.round(((promoters - detractors) / n) * 100),
					promoters,
					detractors,
					passives: n - promoters - detractors
				};
			}
			return { kind: 'numeric-scale', n, avg, bars, nps, maxValue: max };
		}
		case 'ranking': {
			const lists = vals as string[][];
			const rows = q.options
				.map((o) => {
					const pos = lists
						.map((v) => v.indexOf(o.id))
						.filter((p) => p >= 0)
						.map((p) => p + 1);
					return {
						label: o.label,
						avg: pos.length ? pos.reduce((a, b) => a + b, 0) / pos.length : Infinity
					};
				})
				.sort((a, b) => a.avg - b.avg);
			return { kind: 'ranking', n, rows };
		}
		case 'matrix': {
			const grids = vals as Record<string, string>[];
			const rows = q.rows.map((r) => {
				const counts = q.columns.map((c) => grids.filter((g) => g[r.id] === c.id).length);
				return { label: r.label, counts, total: counts.reduce((a, b) => a + b, 0) };
			});
			return { kind: 'matrix', n, columns: q.columns.map((c) => c.label), rows };
		}
		case 'number': {
			const nums = (vals as number[]).slice().sort((a, b) => a - b);
			return {
				kind: 'number',
				n,
				avg: n ? nums.reduce((a, b) => a + b, 0) / n : NaN,
				median: median(nums),
				min: nums[0],
				max: nums[nums.length - 1],
				values: vals as number[]
			};
		}
		case 'date':
			// chronological, shown as TT.MM.JJJJ
			return {
				kind: 'text',
				n,
				values: (vals as string[]).slice().sort().map(formatIsoDate)
			};
		default:
			return { kind: 'text', n, values: vals.map(String) };
	}
}

/** Readable form of an answer (individual view and CSV). */
export function formatAnswer(q: InputQuestion, a: Answers, rowId?: string): string | null {
	const v = a[q.id];
	if (!answered(v)) return null;
	const label = (id: string) => {
		if (id === OTHER) {
			const text = a[otherKey(q.id)];
			return `Sonstiges: ${typeof text === 'string' ? text : ''}`;
		}
		const opts = 'options' in q ? q.options : [];
		return opts.find((o) => o.id === id)?.label ?? '(entfernte Option)';
	};
	switch (q.type) {
		case 'choice':
		case 'dropdown':
			return label(v as string);
		case 'checkbox':
			return (v as string[]).map(label).join(', ');
		case 'ranking':
			return (v as string[]).map((id, i) => `${i + 1}. ${label(id)}`).join(', ');
		case 'matrix': {
			const grid = v as Record<string, string>;
			const col = (rid: string) => q.columns.find((c) => c.id === grid[rid])?.label ?? '';
			if (rowId) return col(rowId);
			return q.rows.map((r) => `${r.label}: ${col(r.id) || '–'}`).join('\n');
		}
		case 'date':
			return typeof v === 'string' ? formatIsoDate(v) : JSON.stringify(v);
		default:
			return typeof v === 'string' || typeof v === 'number' ? String(v) : JSON.stringify(v);
	}
}

// ---------- CSV ----------
function csvCell(value: string | number | null | undefined): string {
	if (typeof value === 'number') return String(value); // real numbers stay numbers in Excel
	let s = value ?? '';
	if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // protects against formula injection in Excel
	return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV with semicolons and a BOM, so Excel (German/Swiss locale) opens umlauts and columns correctly. */
export function buildCsv(data: SurveyData, responses: StoredResponse[]): string {
	const cols: { q: InputQuestion; rowId?: string; label: string }[] = [];
	for (const q of data.questions.filter(isInput)) {
		if (q.type === 'matrix') {
			for (const r of q.rows) cols.push({ q, rowId: r.id, label: `${q.title} [${r.label}]` });
		} else cols.push({ q, label: q.title || '(ohne Titel)' });
	}
	const header = ['ID', 'Eingegangen', ...cols.map((c) => c.label)];
	const lines = [header.map(csvCell).join(';')];
	for (const r of responses) {
		const line: (string | number)[] = [r.id, new Date(r.createdAt).toISOString()];
		for (const c of cols) {
			const v = r.answers[c.q.id];
			// numeric answers are written as numbers, not as (formula-protected) text;
			// dates stay ISO (JJJJ-MM-TT): Excel recognises them and they sort correctly
			if (typeof v === 'number') line.push(v);
			else if (c.q.type === 'date' && typeof v === 'string') line.push(v);
			else line.push(formatAnswer(c.q, r.answers, c.rowId) ?? '');
		}
		lines.push(line.map(csvCell).join(';'));
	}
	return '﻿' + lines.join('\r\n');
}
