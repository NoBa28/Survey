// State of the survey editor: data, autosave, structural changes.
import { tick } from 'svelte';
import { defaultsFor } from '#lib/survey/templates.ts';
import { uid } from '#lib/survey/logic.ts';
import type {
	Option,
	Question,
	QuestionType,
	SurveyData,
	SurveyStatus
} from '#lib/survey/schema.ts';

export type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'expired';

export class EditorState {
	readonly id: string;
	data: SurveyData = $state({} as SurveyData);
	status: SurveyStatus = $state('draft');
	active: string | null = $state(null);
	saveState: SaveState = $state('saved');
	saveError = $state('');

	#timer: ReturnType<typeof setTimeout> | null = null;
	#inflight: Promise<void> = Promise.resolve();
	#lastSaved: string;

	constructor(id: string, data: SurveyData, status: SurveyStatus) {
		this.id = id;
		this.data = data;
		this.status = status;
		this.#lastSaved = JSON.stringify(data);
	}

	/** Called by an $effect on every change. */
	changed(snapshot: string): void {
		if (snapshot === this.#lastSaved) return;
		// Session expired: stop saving. Repeated 401 responses would otherwise trigger
		// Fail2Ban on the server and block your own IP for every service.
		if (this.saveState === 'expired') return;
		this.saveState = 'dirty';
		if (this.#timer) clearTimeout(this.#timer);
		this.#timer = setTimeout(() => {
			this.#inflight = this.#queueSave();
		}, 700);
	}

	get pending(): boolean {
		return this.#timer !== null || this.saveState === 'saving' || this.saveState === 'expired';
	}

	/** Saves only after the previous save has finished, so requests cannot overtake each other. */
	#queueSave(): Promise<void> {
		this.#timer = null;
		return this.#inflight.then(() => this.#save());
	}

	async #save(): Promise<void> {
		if (this.saveState === 'expired') return;
		const snapshot = JSON.stringify(this.data);
		const body = `{"data":${snapshot}}`;
		this.saveState = 'saving';
		try {
			const res = await fetch(`/api/surveys/${this.id}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body
			});
			if (res.status === 401) {
				if (this.#timer) clearTimeout(this.#timer); // drop the scheduled save
				this.#timer = null;
				this.saveState = 'expired';
				this.saveError =
					'Sitzung abgelaufen – Änderungen seit dem letzten Speichern sind nicht gesichert.';
				return;
			}
			if (!res.ok) {
				const body = (await res.json().catch(() => null)) as App.Error | null;
				throw new Error(body?.message ?? `Fehler ${res.status}`);
			}
			// Exactly what was sent – later edits are picked up by the next scheduled save.
			this.#lastSaved = snapshot;
			this.saveState = this.#timer ? 'dirty' : 'saved';
			this.saveError = '';
		} catch (e) {
			this.saveState = 'error';
			this.saveError = e instanceof Error ? e.message : String(e);
		}
	}

	/** Save again after signing in again (e.g. in another tab). */
	retry(): void {
		this.saveState = 'dirty';
		this.#inflight = this.#queueSave();
	}

	/** Save pending changes right away (before preview, sharing or leaving the page). */
	async flush(): Promise<void> {
		if (this.#timer && this.saveState !== 'expired') {
			clearTimeout(this.#timer);
			this.#inflight = this.#queueSave();
		}
		await this.#inflight;
	}

	async setStatus(status: SurveyStatus): Promise<void> {
		await this.flush();
		const res = await fetch(`/api/surveys/${this.id}`, {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ status })
		});
		if (!res.ok) throw new Error('Status konnte nicht geändert werden.');
		this.status = status;
	}

	// ---------- Structure ----------
	get questions(): Question[] {
		return this.data.questions;
	}

	add(type: QuestionType, at = this.questions.length): void {
		const q = defaultsFor(type);
		this.questions.splice(at, 0, q);
		this.active = q.id;
		focusLater('title-' + q.id);
	}

	changeType(index: number, type: QuestionType): void {
		this.questions[index] = defaultsFor(type, $state.snapshot(this.questions[index]));
	}

	move(index: number, delta: number): void {
		const j = index + delta;
		if (j < 0 || j >= this.questions.length) return;
		const [q] = this.questions.splice(index, 1);
		this.questions.splice(j, 0, q);
	}

	duplicate(index: number): void {
		const copy: Question = structuredClone($state.snapshot(this.questions[index]));
		copy.id = uid();
		const fresh = (items: Option[]) => items.map((o) => ({ ...o, id: uid(6) }));
		if ('options' in copy) copy.options = fresh(copy.options);
		if (copy.type === 'matrix') {
			copy.rows = fresh(copy.rows);
			copy.columns = fresh(copy.columns);
		}
		this.questions.splice(index + 1, 0, copy);
		this.active = copy.id;
		focusLater('title-' + copy.id);
	}

	remove(index: number): void {
		this.questions.splice(index, 1);
		this.active = null;
	}
}

export function focusLater(id: string): void {
	void tick().then(() => {
		const el = document.getElementById(id);
		if (el instanceof HTMLElement) {
			el.focus();
			el.scrollIntoView({ block: 'center', behavior: 'smooth' });
		}
	});
}
