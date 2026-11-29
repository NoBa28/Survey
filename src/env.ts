import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'Path to the SQLite database file, e.g. `data/survey.db`.',
		schema: (v) => v || 'data/survey.db'
	},
	ORIGIN: {
		description: 'Public address of the app, e.g. `https://survey.example.com`.'
	},
	BETTER_AUTH_SECRET: {
		description: 'Secret key for sessions (at least 32 random characters).',
		schema: (v) => {
			if (!v || v.length < 32)
				throw new Error('BETTER_AUTH_SECRET must be at least 32 characters long');
			return v;
		}
	},
	PROXY_IP_HEADER: {
		description:
			'Header in which the reverse proxy sends the real client IP, e.g. `X-Real-IP` (SWAG).',
		schema: (v) => v?.trim().toLowerCase() || undefined
	},
	PROXY_SECRET: {
		description:
			'Secret shared with the reverse proxy (header `X-Proxy-Secret`). PROXY_IP_HEADER is trusted only with it.',
		schema: (v) => {
			const s = v?.trim();
			if (!s) return undefined;
			if (s.length < 32) throw new Error('PROXY_SECRET must be at least 32 characters long');
			return s;
		}
	},
	SURVEY_RETENTION_DAYS: {
		description:
			'Surveys (including answers) are deleted this many days after they were created. Default: 30.',
		schema: (v) => {
			const days = v ? Number(v) : 30;
			if (!Number.isInteger(days) || days < 1)
				throw new Error('SURVEY_RETENTION_DAYS must be a whole number ≥ 1');
			return days;
		}
	},
	OWNER_EMAIL: {
		description:
			'Email address of the single account. Only it can register – required, so nobody else can get there first.',
		schema: (v) => {
			const email = v?.trim().toLowerCase();
			if (!email || !email.includes('@'))
				throw new Error('OWNER_EMAIL must be set (email of the single account)');
			return email;
		}
	}
});
