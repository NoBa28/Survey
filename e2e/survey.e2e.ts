// End-to-end tests along the requirements:
// 1. There is exactly one account (the first one registered) – a second one is not possible
// 2. Create and publish a survey
// 3. Share by link – answer without an account
// 4. Only the owner sees and analyses the answers
import { expect, test, type Browser, type Page } from '@playwright/test';

const stamp = Date.now();
const alice = { name: 'Alice', email: 'alice@example.com', password: 'password-alice' };
const bob = { name: 'Bob', email: `bob-${stamp}@example.com`, password: 'password-bob-1' };

async function register(browser: Browser, user: typeof alice): Promise<Page> {
	const page = await (await browser.newContext()).newPage();
	await page.goto('/register');
	await page.getByLabel('Name').fill(user.name);
	await page.getByLabel('E-Mail').fill(user.email);
	await page.getByLabel(/Passwort/).fill(user.password);
	await page.getByRole('button', { name: 'Registrieren' }).click();
	await expect(page.getByRole('heading', { name: 'Meine Umfragen' })).toBeVisible();
	return page;
}

async function createSurvey(page: Page): Promise<string> {
	await page.getByRole('button', { name: '+ Neue Umfrage' }).click();
	await page.waitForURL(/\/surveys\/\w+\/edit/);
	return page.url().match(/surveys\/(\w+)\/edit/)![1];
}

/** Anonymous person without an account */
const anonymous = async (browser: Browser) => (await browser.newContext()).newPage();

test.describe.serial('Create, share, answer and analyse a survey', () => {
	let alicePage: Page;
	let surveyId: string;

	test('Alice creates the account and a survey', async ({ browser }) => {
		alicePage = await register(browser, alice);
		surveyId = await createSurvey(alicePage);
		const p = alicePage;

		await p.getByLabel('Titel', { exact: true }).fill('Team outing');
		// Edit the first question (single choice)
		await p.getByRole('button', { name: /Einfachauswahl: Unbenannte Frage bearbeiten/ }).click();
		await p.getByLabel('Fragetext').fill('Which destination?');
		await p.getByLabel('Option 1').fill('Mountains');
		await p.getByRole('button', { name: '+ Option hinzufügen' }).click();
		await p.getByLabel('Option 2').fill('Lake');
		await p.getByText('Pflichtfrage').click();
		await p.getByRole('button', { name: 'Fertig' }).click();
		// New page with a rating
		await p.getByRole('button', { name: '+ Frage hinzufügen' }).click();
		await p.getByRole('button', { name: /Neue Seite/ }).click();
		await p.getByRole('button', { name: 'Fertig' }).click();
		await p.getByRole('button', { name: '+ Frage hinzufügen' }).click();
		await p.getByRole('button', { name: /Bewertung/ }).click();
		await p.getByLabel('Fragetext').fill('How motivated are you?');
		await p.getByRole('button', { name: 'Fertig' }).click();
		await expect(p.locator('.save-state')).toHaveText('Gespeichert', { timeout: 5000 });
	});

	test('A draft cannot be reached through the link yet', async ({ browser }) => {
		const res = await (await anonymous(browser)).goto(`/s/${surveyId}`);
		expect(res?.status()).toBe(404);
	});

	test('Preview and tabs stay in the same tab and lead back', async () => {
		const p = alicePage;
		const pagesBefore = p.context().pages().length;
		await p.getByRole('link', { name: 'Vorschau' }).click();
		await p.waitForURL(new RegExp(`/s/${surveyId}\\?preview=1$`));
		expect(p.context().pages().length).toBe(pagesBefore); // no new browser tab
		await expect(p.getByText('Vorschau – Antworten werden nicht gespeichert.')).toBeVisible();
		await expect(p.getByRole('heading', { name: 'Team outing' })).toBeVisible();

		await p.getByRole('link', { name: '← Zurück zum Editor' }).click();
		await p.waitForURL(new RegExp(`/surveys/${surveyId}/edit$`));

		await p.getByRole('link', { name: 'Antworten (0)' }).click();
		await p.waitForURL(new RegExp(`/surveys/${surveyId}/results$`));
		await p.getByRole('link', { name: 'Fragen', exact: true }).click();
		await p.waitForURL(new RegExp(`/surveys/${surveyId}/edit$`));
	});

	test('Alice publishes and gets the link to share', async () => {
		await alicePage.getByRole('button', { name: 'Veröffentlichen' }).click();
		await expect(alicePage.locator('.badge.open')).toBeVisible();
		await alicePage.getByRole('button', { name: 'Teilen' }).click();
		await expect(alicePage.getByLabel(/Link zur Umfrage/)).toHaveValue(
			new RegExp(`/s/${surveyId}$`)
		);
		await alicePage.keyboard.press('Escape');
	});

	test('A person without an account answers through the link', async ({ browser }) => {
		const p = await anonymous(browser);
		await p.goto(`/s/${surveyId}`);
		await expect(p.getByRole('heading', { name: 'Team outing' })).toBeVisible();
		// respondents see nothing of the owner's navigation
		await expect(p.getByRole('navigation', { name: 'Umfrage verwalten' })).toHaveCount(0);
		await p.getByRole('button', { name: 'Weiter' }).click();
		await expect(p.getByText('Diese Frage ist erforderlich.')).toBeVisible();
		await p.getByLabel('Lake').check();
		await p.getByRole('button', { name: 'Weiter' }).click();
		await expect(p.getByText('Seite 2 von 2')).toBeVisible();
		await p.getByLabel('4 von 5 Sternen').check({ force: true });
		// The notice required by FMG Art. 45c is shown before submitting
		await expect(p.locator('.storage-note')).toContainText(
			'merkt sich Ihr Browser nach dem Absenden'
		);
		await p.getByRole('button', { name: 'Absenden' }).click();
		await expect(p.getByText('Vielen Dank! Ihre Antwort wurde gespeichert.')).toBeVisible();

		// Reload: the same person cannot answer again by accident
		await p.reload();
		await expect(p.getByText('Sie haben an dieser Umfrage bereits teilgenommen.')).toBeVisible();
		await expect(p.getByRole('button', { name: 'Weiter' })).toHaveCount(0);
		// Browser storage only, no cookie
		expect(await p.context().cookies()).toEqual([]);
		expect(await p.evaluate((id) => localStorage.getItem(`survey-done:${id}`), surveyId)).toBe('1');
	});

	test('A second person without an account answers too', async ({ browser }) => {
		const p = await anonymous(browser);
		await p.goto(`/s/${surveyId}`);
		await p.getByLabel('Mountains').check();
		await p.getByRole('button', { name: 'Weiter' }).click();
		await p.getByRole('button', { name: 'Absenden' }).click();
		await expect(p.getByText('Vielen Dank!')).toBeVisible();
	});

	test('The server rejects incomplete answers', async ({ request }) => {
		const res = await request.post(`/api/s/${surveyId}/responses`, { data: { answers: {} } });
		expect(res.status()).toBe(400);
		const body = (await res.json()) as { message: string };
		expect(body.message).toMatch(/erforderlich/);
	});

	test('Alice sees and analyses the answers', async () => {
		const p = alicePage;
		await p.goto(`/surveys/${surveyId}/results`);
		await expect(p.getByRole('heading', { name: '2 Antworten' })).toBeVisible();
		await expect(p.locator('.bars').first()).toContainText('Lake');
		await p.getByRole('link', { name: 'Einzelantworten' }).click();
		await expect(p.getByText('Antwort 2 von 2')).toBeVisible();

		const csv = await p.request.get(`/surveys/${surveyId}/export.csv`);
		expect(csv.headers()['content-type']).toContain('text/csv');
		const text = await csv.text();
		expect(text).toContain('Which destination?');
		expect(text).toContain('Lake');
	});

	test('A second account cannot be created', async ({ browser }) => {
		const p = await anonymous(browser);
		await p.goto('/register');
		await expect(p).toHaveURL(/\/login/); // registration redirects to the sign-in page
		await expect(p.getByRole('link', { name: 'Registrieren' })).toHaveCount(0);

		// A direct call of the sign-up API is rejected too
		const res = await p.request.post('/api/auth/sign-up/email', {
			data: { name: bob.name, email: bob.email, password: bob.password },
			headers: { Origin: 'http://localhost:4173' }
		});
		expect(res.ok()).toBe(false);
		await p.goto('/login');
		await p.getByLabel('E-Mail').fill(bob.email);
		await p.getByLabel('Passwort').fill(bob.password);
		await p.getByRole('button', { name: 'Anmelden' }).click();
		await expect(p.getByText('E-Mail oder Passwort ist falsch.')).toBeVisible();
	});

	test('Without an account there is no access to the results', async ({ browser }) => {
		const p = await anonymous(browser);
		const res = await p.request.get(`/surveys/${surveyId}/export.csv`, { maxRedirects: 0 });
		expect([303, 401]).toContain(res.status());
	});

	test('After closing, no more answers are accepted', async ({ browser }) => {
		await alicePage.goto(`/surveys/${surveyId}/edit`);
		await alicePage.getByRole('button', { name: 'Schliessen' }).click();
		await expect(alicePage.locator('.badge.closed')).toBeVisible();

		const p = await anonymous(browser);
		await p.goto(`/s/${surveyId}`);
		await expect(p.getByText('nimmt keine Antworten mehr entgegen')).toBeVisible();
	});

	test('Surveys show their automatic deletion date', async () => {
		await alicePage.goto('/surveys');
		await expect(alicePage.getByText(/Wird am .* automatisch gelöscht/).first()).toBeVisible();
	});

	test('Autosave: one save per change, and only one 401 after the session expires', async ({
		browser
	}) => {
		const ctx = await browser.newContext();
		const p = await ctx.newPage();
		await p.goto('/login');
		await p.getByLabel('E-Mail').fill(alice.email);
		await p.getByLabel('Passwort').fill(alice.password);
		await p.getByRole('button', { name: 'Anmelden' }).click();
		await expect(p.getByRole('heading', { name: 'Meine Umfragen' })).toBeVisible();
		await p.getByRole('button', { name: '+ Neue Umfrage' }).click();
		await p.waitForURL(/\/edit/);

		// Normal case: one change = exactly one save
		let saves = 0;
		p.on('request', (r) => {
			if (r.method() === 'PUT' && r.url().includes('/api/surveys/')) saves++;
		});
		await p.getByLabel('Titel', { exact: true }).fill('Einmal speichern');
		await expect(p.locator('.save-state')).toHaveText('Gespeichert', { timeout: 5000 });
		await p.waitForTimeout(1000);
		expect(saves).toBe(1);

		let unauthorized = 0;
		p.on('response', (r) => {
			if (r.url().includes('/api/surveys/') && r.status() === 401) unauthorized++;
		});
		await ctx.clearCookies(); // the session «expires»
		const title = p.getByLabel('Titel', { exact: true });
		for (const text of ['A', 'AB', 'ABC']) {
			await title.fill(text);
			await p.waitForTimeout(900); // longer than the autosave delay
		}
		await expect(p.getByText('Ihre Sitzung ist abgelaufen.')).toBeVisible();
		expect(unauthorized).toBe(1);
	});
});
