export const toasts = $state<{ id: number; message: string }[]>([]);
let next = 0;

export function toast(message: string, ms = 2400): void {
	const id = ++next;
	toasts.push({ id, message });
	setTimeout(() => {
		const i = toasts.findIndex((t) => t.id === id);
		if (i >= 0) toasts.splice(i, 1);
	}, ms);
}
