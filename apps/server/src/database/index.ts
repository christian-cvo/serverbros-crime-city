// Database - SQLite with Drizzle ORM

import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema.js';
import { config } from '../configuration/index.js';
import { createLogger } from '../monitoring/logger.js';

const logger = createLogger('database');

let dbInstance: ReturnType<typeof drizzle> | null = null;
let sqliteInstance: Database.Database | null = null;

export function initializeDatabase(): ReturnType<typeof drizzle> {
  if (dbInstance) return dbInstance;

  const dbPath = config.DATABASE_PATH;
  logger.info(`Opening database at ${dbPath}`);

  // Ensure directory exists
  import('fs').then(fs => {
    const dir = dbPath.substring(0, dbPath.lastIndexOf('/'));
    if (dir && !fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });

  sqliteInstance = new Database(dbPath);

  // Enable WAL mode for better concurrency
  sqliteInstance.pragma('journal_mode = WAL');
  sqliteInstance.pragma('synchronous = NORMAL');
  sqliteInstance.pragma('cache_size = -32768'); // 32MB cache
  sqliteInstance.pragma('temp_store = MEMORY');
  sqliteInstance.pragma('mmap_size = 268435456'); // 256MB mmap

  // Enable foreign keys
  sqliteInstance.pragma('foreign_keys = ON');

  dbInstance = drizzle(sqliteInstance, { schema });

  logger.info('Database initialized with WAL mode');
  return dbInstance;
}

export function getDatabase() {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call initializeDatabase() first.');
  }
  return dbInstance;
}

export function closeDatabase(): void {
  if (sqliteInstance) {
    logger.info('Closing database');
    sqliteInstance.close();
    sqliteInstance = null;
    dbInstance = null;
  }
}

// Transaction helper
export async function withTransaction<T>(fn: (tx: ReturnType<typeof drizzle>) => Promise<T>): Promise<T> {
  const db = getDatabase();
  return db.transaction(fn)();
}

// Backup helper
export function backupDatabase(backupPath: string): void {
  if (!sqliteInstance) throw new Error('Database not initialized');

  const backup = new Database(backupPath);
  sqliteInstance.backup(backup);
  backup.close();
  logger.info(`Database backed up to ${backupPath}`);
}

// Integrity check
export function checkIntegrity(): boolean {
  if (!sqliteInstance) throw new Error('Database not initialized');

  const result = sqliteInstance.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
  const isOk = result.integrity_check === 'ok';
  logger.info(`Database integrity check: ${isOk ? 'OK' : 'FAILED'}`, { result: result.integrity_check });
  return isOk;
}

export { schema };