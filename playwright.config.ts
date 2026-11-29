import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
	testMatch: '**/*.e2e.{ts,js}',
	fullyParallel: false,
	workers: 1,
	use: {
		baseURL: `http://localhost:${PORT}`,
		...devices['Desktop Chrome'],
		// Optionally use an installed Chromium (otherwise: npx playwright install chromium)
		launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
	},
	webServer: {
		// Production build with a fresh test database
		command: 'rm -rf .e2e && npm run build && node build',
		port: PORT,
		timeout: 180_000,
		env: {
			PORT: String(PORT),
			ORIGIN: `http://localhost:${PORT}`,
			DATABASE_URL: '.e2e/e2e.db',
			OWNER_EMAIL: 'alice@example.com',
			BETTER_AUTH_SECRET: 'e2e-test-secret-e2e-test-secret-0123456789'
		}
	}
});
