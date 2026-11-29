// One shared tooltip for all charts (follows the mouse; keyboard users get the same text via title/aria-label).
export const tip = $state({ text: '', x: 0, y: 0 });

export function hover(text: string) {
	return {
		onmousemove: (e: MouseEvent) => Object.assign(tip, { text, x: e.clientX, y: e.clientY }),
		onmouseleave: () => (tip.text = '')
	};
}
