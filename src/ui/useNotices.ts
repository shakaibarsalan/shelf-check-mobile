import { useCallback, useEffect, useRef, useState } from "react";
import type { Files } from "../data/db";
import { type NoticeRow, type Place, page } from "../data/notices";

const PAUSE = 180;

/** The list of notices, a page at a time. Answers to an older search that come in late are dropped. */
export function useNotices(files: () => Promise<Files>, typed: string, fresh: string | null) {
  const [rows, setRows] = useState<NoticeRow[]>([]);
  const [done, setDone] = useState(false);
  const next = useRef<Place | null>(null);
  const search = useRef(0);
  const busy = useRef(false);

  const read = useCallback(
    async (first: boolean) => {
      const mine = first ? ++search.current : search.current;
      busy.current = true;
      const { notices } = await files();
      const result = await page(notices, typed, first ? null : next.current);
      if (mine !== search.current) return;
      next.current = result.next;
      setRows((old) => (first ? result.rows : [...old, ...result.rows]));
      setDone(!result.next);
      busy.current = false;
    },
    [files, typed],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: a refresh that brought new notices starts the list again
  useEffect(() => {
    const wait = setTimeout(() => read(true), typed ? PAUSE : 0);
    return () => clearTimeout(wait);
  }, [read, fresh]);

  const more = useCallback(() => {
    if (next.current && !busy.current) read(false);
  }, [read]);

  return { rows, done, more };
}
