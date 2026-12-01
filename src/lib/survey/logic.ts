// Logic shared by browser and server: pages and validation.
import type { Answers, AnswerValue, Question, QuestionOf, QuestionType } from './schema';

export const OTHER = '__other__';
export const otherKey = (questionId: string) => questionId + OTHER;

export const TYPES: Record<QuestionType, { label: string; icon: string }> = {
	text: { label: 'Kurzantwort', icon: 'Aa' },
	paragraph: { label: 'Langer Text', icon: '¶' },
	choice: { label: 'Einfachauswahl', icon: '◉' },
	checkbox: { label: 'Mehrfachauswahl', icon: '☑' },
	dropdown: { label: 'Dropdown', icon: '▾' },
	rating: { label: 'Bewertung (Sterne)', icon: '★' },
	scale: { label: 'Skala', icon: '⇔' },
	ranking: { label: 'Rangfolge', icon: '↕' },
	matrix: { label: 'Matrix / Likert', icon: '▦' },
	number: { label: 'Zahl', icon: '#' },
	email: { label: 'E-Mail', icon: '@' },
	date: { label: 'Datum', icon: '📅' },
	statement: { label: 'Text / Hinweis', icon: 'ℹ' },
	section: { label: 'Neue Seite', icon: '§' }
};

export type InputQuestion = Exclude<Question, { type: 'statement' | 'section' }>;

export const isInput = (q: Question): q is InputQuestion =>
	q.type !== 'statement' && q.type !== 'section';

export interface Page {
	id: string;
	title: string;
	description: string;
	items: Question[];
}

/** Splits the question list into pages at each section. */
export function buildPages(questions: Question[]): Page[] {
	const pages: Page[] = [{ id: '__start', title: '', description: '', items: [] }];
	for (const q of questions) {
		if (q.type === 'section') {
			pages.push({ id: q.id, title: q.title, description: q.description ?? '', items: [] });
		} else {
			pages[pages.length - 1].items.push(q);
		}
	}
	if (pages.length > 1 && pages[0].items.length === 0) pages.shift();
	return pages;
}

export function isEmpty(v: AnswerValue | undefined | null): boolean {
	if (v === undefined || v === null || v === '') return true;
	if (Array.isArray(v)) return v.length === 0;
	if (typeof v === 'object') return Object.keys(v).length === 0;
	return false;
}

export function scaleRange(q: QuestionOf<'scale'>): [number, number] {
	const min = q.min ?? 1;
	const max = q.max ?? (min === 0 ? 10 : 5);
	return [min, Math.max(max, min + 1)];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ids = (items: { id: string }[]) => new Set(items.map((o) => o.id));
const isStrArray = (v: unknown): v is string[] =>
	Array.isArray(v) && v.every((x) => typeof x === 'string');

/** YYYY-MM-DD and a day that really exists (Date.parse accepts e.g. 2023-02-29). */
export function isCalendarDate(v: unknown): v is string {
	if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
	const d = new Date(v + 'T00:00:00Z');
	return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** Plausible range for date answers when the question sets no own limit. */
export const DATE_MIN = '1900-01-01';
export const DATE_MAX = '2100-12-31';

/** Earliest and latest allowed date of a question (ISO strings, compare as text). */
export function dateRange(q: QuestionOf<'date'>): [string, string] {
	return [q.minDate ?? DATE_MIN, q.maxDate ?? DATE_MAX];
}

/** '2024-03-05' → '05.03.2024' (Swiss format). Other values are returned unchanged. */
export function formatIsoDate(v: string): string {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
	return m ? `${m[3]}.${m[2]}.${m[1]}` : v;
}

/**
 * Settings of a question that contradict each other, so that nobody could answer it.
 * Used by the editor (as a hint) and by the schema (the server refuses to save them).
 */
export function settingsProblem(q: Question): string | null {
	switch (q.type) {
		case 'text':
		case 'paragraph':
			if (q.minLength != null && q.maxLength != null && q.minLength > q.maxLength)
				return 'Die minimale Zeichenzahl ist grösser als die maximale.';
			return null;
		case 'checkbox': {
			const available = q.options.length + (q.allowOther ? 1 : 0);
			if (q.minSelect && q.maxSelect && q.minSelect > q.maxSelect)
				return '«Mindestens auswählen» ist grösser als «Höchstens auswählen».';
			if (q.minSelect && q.minSelect > available)
				return `«Mindestens auswählen» ist grösser als die Anzahl Optionen (${available}).`;
			return null;
		}
		case 'number':
			if (q.min != null && q.max != null && q.min > q.max)
				return 'Das Minimum ist grösser als das Maximum.';
			if (q.integer && q.min != null && q.max != null && Math.ceil(q.min) > Math.floor(q.max))
				return 'Zwischen Minimum und Maximum liegt keine ganze Zahl.';
			return null;
		case 'date': {
			const [min, max] = dateRange(q);
			if (min > max)
				return `Das früheste Datum (${formatIsoDate(min)}) liegt nach dem spätesten (${formatIsoDate(max)}).`;
			return null;
		}
		default:
			return null;
	}
}

/** Returns an error message, or null if the answer is valid. */
export function validateAnswer(
	q: InputQuestion,
	v: AnswerValue | undefined,
	answers: Answers = {}
): string | null {
	if (isEmpty(v)) return q.required ? 'Diese Frage ist erforderlich.' : null;

	const checkOther = (allowOther?: boolean) => {
		const t = answers[otherKey(q.id)];
		if (!allowOther) return 'Ungültige Auswahl.';
		if (typeof t !== 'string' || !t.trim()) return 'Bitte «Sonstiges» ausfüllen.';
		if (t.length > 1000) return 'Text zu lang.';
		return null;
	};

	switch (q.type) {
		case 'text':
		case 'paragraph': {
			if (typeof v !== 'string') return 'Ungültige Antwort.';
			const max = q.maxLength ?? (q.type === 'text' ? 500 : 10_000);
			if (v.length > max) return `Maximal ${max} Zeichen.`;
			if (q.required && !v.trim()) return 'Diese Frage ist erforderlich.';
			if (q.minLength && v.trim().length < q.minLength) return `Mindestens ${q.minLength} Zeichen.`;
			return null;
		}
		case 'email':
			return typeof v === 'string' && v.length <= 320 && EMAIL_RE.test(v.trim())
				? null
				: 'Bitte eine gültige E-Mail-Adresse eingeben.';
		case 'number': {
			if (typeof v !== 'number' || !Number.isFinite(v)) return 'Bitte eine Zahl eingeben.';
			if (q.integer && !Number.isInteger(v)) return 'Bitte eine ganze Zahl eingeben.';
			if (q.min != null && v < q.min) return `Mindestens ${q.min}.`;
			if (q.max != null && v > q.max) return `Höchstens ${q.max}.`;
			return null;
		}
		case 'date': {
			if (!isCalendarDate(v)) return 'Bitte ein gültiges Datum eingeben.';
			const [min, max] = dateRange(q);
			if (v < min) return `Frühestens ${formatIsoDate(min)}.`;
			if (v > max) return `Spätestens ${formatIsoDate(max)}.`;
			return null;
		}
		case 'choice':
		case 'dropdown':
			if (v === OTHER) return checkOther(q.allowOther);
			return typeof v === 'string' && ids(q.options).has(v) ? null : 'Ungültige Auswahl.';
		case 'checkbox': {
			if (!isStrArray(v) || new Set(v).size !== v.length) return 'Ungültige Auswahl.';
			const valid = ids(q.options);
			if (v.some((x) => x !== OTHER && !valid.has(x))) return 'Ungültige Auswahl.';
			if (v.includes(OTHER)) {
				const e = checkOther(q.allowOther);
				if (e) return e;
			}
			if (q.minSelect && v.length < q.minSelect)
				return `Bitte mindestens ${q.minSelect} auswählen.`;
			if (q.maxSelect && v.length > q.maxSelect) return `Bitte höchstens ${q.maxSelect} auswählen.`;
			return null;
		}
		case 'rating': {
			const max = q.max ?? 5;
			return Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max
				? null
				: 'Ungültige Bewertung.';
		}
		case 'scale': {
			const [min, max] = scaleRange(q);
			return Number.isInteger(v) && (v as number) >= min && (v as number) <= max
				? null
				: 'Ungültiger Wert.';
		}
		case 'ranking': {
			const valid = ids(q.options);
			if (!isStrArray(v) || v.length !== valid.size || new Set(v).size !== v.length)
				return 'Bitte alle Einträge ordnen.';
			return v.every((x) => valid.has(x)) ? null : 'Ungültige Rangfolge.';
		}
		case 'matrix': {
			if (typeof v !== 'object' || Array.isArray(v)) return 'Ungültige Antwort.';
			const rows = ids(q.rows);
			const cols = ids(q.columns);
			for (const [r, c] of Object.entries(v)) {
				if (!rows.has(r) || !cols.has(c)) return 'Ungültige Antwort.';
			}
			if (q.required && Object.keys(v).length < rows.size) return 'Bitte jede Zeile beantworten.';
			return null;
		}
	}
}

/**
 * Checks a complete submission the way the server does.
 * Unknown keys are dropped; only answers to real questions are stored.
 */
export function checkSubmission(
	questions: Question[],
	raw: Answers
): { ok: true; answers: Answers } | { ok: false; questionId: string; error: string } {
	const answers: Answers = {};
	for (const q of questions) {
		if (!isInput(q)) continue;
		let v = raw[q.id];
		if (typeof v === 'string' && q.type !== 'text' && q.type !== 'paragraph') v = v.trim();
		const error = validateAnswer(q, v, raw);
		if (error) return { ok: false, questionId: q.id, error: `${q.title || 'Frage'}: ${error}` };
		if (v === undefined || isEmpty(v)) continue;
		answers[q.id] = v;
		if (v === OTHER || (Array.isArray(v) && v.includes(OTHER))) {
			const text = raw[otherKey(q.id)];
			answers[otherKey(q.id)] = typeof text === 'string' ? text.trim() : '';
		}
	}
	return { ok: true, answers };
}

export function uid(len = 8): string {
	const a = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	const bytes = new Uint8Array(len);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (b) => a[b % a.length]).join('');
}
