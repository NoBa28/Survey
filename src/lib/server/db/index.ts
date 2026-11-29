import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { building } from '$app/env';
import { DATABASE_URL } from '$app/env/private';
import * as schema from './schema';

function open() {
	if (building) return new Database(':memory:');
	fs.mkdirSync(path.dirname(path.resolve(DATABASE_URL)), { recursive: true });
	const client = new Database(DATABASE_URL);
	client.pragma('journal_mode = WAL');
	client.pragma('foreign_keys = ON');
	client.pragma('busy_timeout = 5000');
	return client;
}

export const db = drizzle(open(), { schema });

// Apply migrations at startup – so a deployment needs no separate step.
if (!building) {
	migrate(db, { migrationsFolder: process.env.MIGRATIONS_DIR ?? 'drizzle' });
}
