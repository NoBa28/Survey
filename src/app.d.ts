import type { User, Session } from 'better-auth';

declare global {
	namespace App {
		interface Locals {
			user?: User;
			/** Verified client IP (see client-ip.ts) */
			clientIp: string;
			session?: Session;
		}
		interface PageData {
			user?: { id: string; name: string; email: string } | null;
		}
		interface Error {
			message: string;
			questionId?: string;
		}
	}
}

export {};
