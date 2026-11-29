// Determines the real client IP. An IP header (e.g. X-Real-IP from SWAG) is trusted only if the
// request provably comes from the reverse proxy: it must carry the shared secret. Otherwise other
// containers in the same Docker network could fake any IP and get around the rate limits.
import { timingSafeEqual } from 'node:crypto';

export const PROXY_SECRET_HEADER = 'x-proxy-secret';
/** Internal header that carries the verified IP to Better Auth. A value sent from outside is discarded. */
export const VERIFIED_IP_HEADER = 'x-verified-client-ip';

export interface ClientIpConfig {
	/** Proxy header with the client IP, lower case (e.g. 'x-real-ip'), or undefined */
	ipHeader?: string;
	/** Secret shared with the proxy, or undefined */
	secret?: string;
}

export function secretMatches(sent: string | null, secret: string): boolean {
	const a = Buffer.from(sent ?? '');
	const b = Buffer.from(secret);
	// timingSafeEqual needs equal lengths; comparing lengths reveals only the length, not the content
	return a.length === b.length && timingSafeEqual(a, b);
}

export function fromTrustedProxy(headers: Headers, cfg: ClientIpConfig): boolean {
	return !!cfg.secret && secretMatches(headers.get(PROXY_SECRET_HEADER), cfg.secret);
}

/**
 * @param headers   headers of the incoming request
 * @param socketIp  IP of the direct TCP connection (behind SWAG: the IP of the SWAG container)
 */
export function resolveClientIp(headers: Headers, socketIp: string, cfg: ClientIpConfig): string {
	if (!cfg.ipHeader) return socketIp;
	if (cfg.secret && !fromTrustedProxy(headers, cfg)) return socketIp;
	const value = headers.get(cfg.ipHeader)?.split(',')[0]?.trim();
	return value || socketIp;
}
