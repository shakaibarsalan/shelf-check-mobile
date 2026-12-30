import { deleteDatabaseAsync, importDatabaseFromAssetAsync, openDatabaseAsync } from "expo-sqlite";
import about from "../../assets/data/about.json";
import type { Files } from "./db";
import { checkEverything, saveSetting, setting } from "./home";
import { HOME_SCHEMA } from "./schema";

/**
 * Copies the notices out of the app on the first start and opens both files. A newer app brings newer notices
 * under a new file name. The old file goes, and what the user typed in is not touched.
 */
export async function openFiles(): Promise<Files> {
  const home = await openDatabaseAsync("home.db");
  await home.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  await home.execAsync(HOME_SCHEMA);

  const name = `notices-${about.version}.db`;
  await importDatabaseFromAssetAsync(name, { assetId: require("../../assets/data/notices.db") });
  const notices = await openDatabaseAsync(name);
  await notices.execAsync("PRAGMA journal_mode = WAL;");

  const files = { home, notices };
  const before = await setting(files, "notices_file");
  if (before !== name) {
    if (before) {
      await checkEverything(files);
      await deleteDatabaseAsync(before).catch(() => {});
    }
    await saveSetting(files, "notices_file", name);
  }
  return files;
}
