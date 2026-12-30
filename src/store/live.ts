import type { Files } from "../data/db";
import { openFiles } from "../data/open";
import { tell } from "../tell";
import { createStore } from ".";

let opened: Promise<Files> | null = null;

/** Opened once, by whoever comes first: a screen, or the background task when no screen is there. */
export function files(): Promise<Files> {
  opened ??= openFiles().catch((error) => {
    opened = null;
    throw error;
  });
  return opened;
}

export const store = createStore({ files, tell });
