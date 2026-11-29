interface ConfirmRequest {
	message: string;
	ok: string;
	resolve: (v: boolean) => void;
}

export const confirmState = $state<{ current: ConfirmRequest | null }>({ current: null });

/** Confirmation dialog as a promise – replaces window.confirm. */
export function confirm(message: string, ok = 'OK'): Promise<boolean> {
	return new Promise((resolve) => {
		confirmState.current = { message, ok, resolve };
	});
}
