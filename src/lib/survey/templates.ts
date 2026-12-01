import { uid } from './logic';
import type { Option, Question, QuestionType, SurveyData } from './schema';

const opts = (...labels: string[]): Option[] => labels.map((label) => ({ id: uid(6), label }));

/** A new, empty survey. */
export const blankSurvey = (): SurveyData => ({
	title: 'Unbenannte Umfrage',
	questions: [{ id: uid(), type: 'choice', title: 'Unbenannte Frage', options: opts('Option 1') }]
});

/** A new question of a type; keeps matching fields of the previous question when the type changes. */
export function defaultsFor(type: QuestionType, prev?: Question): Question {
	const base = {
		id: prev?.id ?? uid(),
		title: prev?.title ?? (type === 'section' ? 'Neue Seite' : ''),
		description: prev?.description
	};
	const required = prev && 'required' in prev ? prev.required : undefined;
	const prevOptions = prev && 'options' in prev ? prev.options : undefined;
	const options = prevOptions?.length ? prevOptions : opts('Option 1');
	const allowOther = prev && 'allowOther' in prev ? prev.allowOther : undefined;
	switch (type) {
		case 'choice':
		case 'dropdown':
		case 'checkbox':
			return { ...base, type, required, options, allowOther };
		case 'ranking':
			return {
				...base,
				type,
				required,
				options: options.length > 1 ? options : [...options, ...opts('Option 2')]
			};
		case 'rating':
			return { ...base, type, required, max: 5 };
		case 'scale':
			return { ...base, type, required, min: 1, max: 5 };
		case 'matrix':
			return {
				...base,
				type,
				required,
				rows: opts('Aussage 1', 'Aussage 2'),
				columns: opts(
					'Stimme gar nicht zu',
					'Stimme nicht zu',
					'Neutral',
					'Stimme zu',
					'Stimme voll zu'
				)
			};
		case 'text':
		case 'paragraph':
		case 'number':
		case 'email':
			return { ...base, type, required };
		case 'date':
			return prev?.type === 'date' ? { ...prev, ...base } : { ...base, type, required };
		case 'statement':
		case 'section':
			return { ...base, type };
	}
}
