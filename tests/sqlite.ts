import { copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setImmediate } from "node:timers";
import type { Db, Files } from "../src/data/db";
import { HOME_SCHEMA, NOTICES_SCHEMA } from "../src/data/schema";

/** The expo-sqlite calls that the app makes, on top of the SQLite inside Node. The SQL in the tests is really run. */
export function nodeDb(file = ":memory:"): Db {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON");
  // On the phone every call goes to another thread and back, so other work can get in between.
  const later = () => new Promise((resolve) => setImmediate(resolve));
  return {
    async execAsync(sql) {
      await later();
      db.exec(sql);
    },
    async runAsync(sql, params) {
      await later();
      const { changes, lastInsertRowid } = db.prepare(sql).run(...params);
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
    },
    async getAllAsync<T>(sql: string, params: (string | number | null)[]) {
      await later();
      return db.prepare(sql).all(...params) as T[];
    },
    async getFirstAsync<T>(sql: string, params: (string | number | null)[]) {
      await later();
      return (db.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    async withTransactionAsync(task) {
      db.exec("BEGIN");
      try {
        await later();
        await task();
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

/** Both files, empty. */
export async function emptyFiles(): Promise<Files> {
  const files = { notices: nodeDb(), home: nodeDb() };
  await files.notices.execAsync(NOTICES_SCHEMA);
  await files.home.execAsync(HOME_SCHEMA);
  return files;
}

/** The notices that ship with the app, in a copy that the test may change, and an empty home. */
export async function shippedFiles(): Promise<Files> {
  const copy = join(mkdtempSync(join(tmpdir(), "shelf-")), "notices.db");
  copyFileSync(join(__dirname, "../assets/data/notices.db"), copy);
  const files = { notices: nodeDb(copy), home: nodeDb() };
  await files.home.execAsync(HOME_SCHEMA);
  return files;
}
