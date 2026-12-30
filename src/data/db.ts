/** The part of an expo-sqlite connection that is used here. The tests hand in the same thing on top of Node's SQLite. */
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: Value[]): Promise<{ changes: number; lastInsertRowId: number }>;
  getAllAsync<T>(sql: string, params: Value[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: Value[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export type Value = string | number | null;

/** The notices that came with the app, and what the user keeps at home. */
export interface Files {
  notices: Db;
  home: Db;
}

const lines = new WeakMap<Db, Promise<unknown>>();

/**
 * Runs a transaction after the ones before it have ended. One connection can only be in one transaction,
 * and a refresh in the background may want to write while the user saves something.
 */
export function inTurn<T>(db: Db, task: () => Promise<T>): Promise<T> {
  const turn = (lines.get(db) ?? Promise.resolve()).then(async () => {
    let result: T | undefined;
    await db.withTransactionAsync(async () => {
      result = await task();
    });
    return result as T;
  });
  lines.set(
    db,
    turn.catch(() => {}),
  );
  return turn;
}
