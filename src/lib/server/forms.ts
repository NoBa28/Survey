export const field = (form: FormData, name: string): string => {
	const v = form.get(name);
	return typeof v === 'string' ? v.trim() : '';
};

/** Like `field`, but without trimming (for passwords). */
export const rawField = (form: FormData, name: string): string => {
	const v = form.get(name);
	return typeof v === 'string' ? v : '';
};
