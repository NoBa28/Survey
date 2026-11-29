export const fmtDate = (ts: number) =>
	new Date(ts).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' });
export const fmtDay = (ts: number) =>
	new Date(ts).toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const fmtNum = (n: number, digits = 1) =>
	Number.isFinite(n) ? n.toLocaleString('de-CH', { maximumFractionDigits: digits }) : '–';
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
