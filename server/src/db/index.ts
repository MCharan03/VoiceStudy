import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { config } from '../config.js';
import { SCHEMA_SQL } from './schema.js';

// Loaded through createRequire so test runners do not try to bundle Node's built-in sqlite.
const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
type SqliteDatabase = InstanceType<typeof DatabaseSync>;

let database: SqliteDatabase | null = null;

const open = (): SqliteDatabase => {
  const location = config.databasePath;
  if (location !== ':memory:') {
    fs.mkdirSync(path.dirname(location), { recursive: true });
  }
  const db = new DatabaseSync(location);
  db.exec(SCHEMA_SQL);
  return db;
};

/** Lazily opens the process-wide database so tests can set DATABASE_PATH first. */
export function getDb(): SqliteDatabase {
  if (!database) database = open();
  return database;
}

/** Test helper: closes and forgets the connection. */
export function closeDb(): void {
  if (!database) return;
  database.close();
  database = null;
}
