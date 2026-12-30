import { configureStore, createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import type { Files } from "../data/db";
import {
  type Answer,
  addItem,
  allItems,
  answer,
  type Found,
  type Item,
  removeItem,
  setting,
  statusOf,
} from "../data/home";
import { type NoticeRow, newest, noticesById } from "../data/notices";
import { type GetJson, type Refreshed, refresh } from "../data/refresh";
import { type Described, keysOf, type Level } from "../matching/compare";
import { matchesFor } from "../matching/lookup";

/** What the store needs from outside. The tests hand in their own. */
export interface Outside {
  files: () => Promise<Files>;
  get?: GetJson;
  tell: (found: Found[]) => Promise<void>;
}

interface HomeState {
  ready: boolean;
  items: Item[];
  checking: boolean;
  /** Why the last check was not a full one, in words for the user. */
  problem: string | null;
  checkedAt: string | null;
  /** The date of the newest notice on this phone. */
  newest: string | null;
}

const initialState: HomeState = {
  ready: false,
  items: [],
  checking: false,
  problem: null,
  checkedAt: null,
  newest: null,
};

type Config = { extra: Outside; state: { home: HomeState } };

/** The files are the truth. After every change the list is read again, so the screen cannot drift away from them. */
export const load = createAsyncThunk<Pick<HomeState, "items" | "checkedAt" | "newest">, void, Config>(
  "home/load",
  async (_, { extra }) => {
    const files = await extra.files();
    const [items, checkedAt, dates] = await Promise.all([
      allItems(files),
      setting(files, "checked_at"),
      newest(files.notices),
    ]);
    return { items, checkedAt, newest: Object.values(dates).sort().at(-1) ?? null };
  },
);

export const add = createAsyncThunk<number, Described, Config>("home/add", async (typed, { extra, dispatch }) => {
  const id = await addItem(await extra.files(), typed);
  await dispatch(load());
  return id;
});

export const say = createAsyncThunk<void, { itemId: number; noticeId: string; said: Answer | null }, Config>(
  "home/say",
  async ({ itemId, noticeId, said }, { extra, dispatch }) => {
    await answer(await extra.files(), itemId, noticeId, said);
    await dispatch(load());
  },
);

export const remove = createAsyncThunk<void, number, Config>("home/remove", async (id, { extra, dispatch }) => {
  await removeItem(await extra.files(), id);
  await dispatch(load());
});

/** Asks the agencies what is new. Runs on a pull, at the start, and in the background, but never twice at a time. */
export const check = createAsyncThunk<Refreshed, void, Config>(
  "home/check",
  async (_, { extra, dispatch }) => {
    const result = await refresh(await extra.files(), extra.get);
    await dispatch(load());
    await extra.tell(result.found);
    return result;
  },
  { condition: (_, { getState }) => !getState().home.checking },
);

const HALF_A_DAY = 12 * 3_600_000;

export const checkIfOld = createAsyncThunk<void, void, Config>("home/checkIfOld", async (_, { getState, dispatch }) => {
  const { checkedAt } = getState().home;
  if (!checkedAt || Date.now() - Date.parse(checkedAt) > HALF_A_DAY) await dispatch(check());
});

export interface Hint {
  level: Level;
  why: string;
  notice: NoticeRow;
}

/** What the notices say about something that is still being typed. Nothing is stored. */
export const look = createAsyncThunk<Hint[], Described, Config>("home/look", async (typed, { extra }) => {
  const files = await extra.files();
  const matches = await matchesFor(files.notices, keysOf(typed));
  const rows = await noticesById(
    files.notices,
    matches.map((m) => m.recallId),
  );
  return matches.flatMap(({ recallId, level, why }) => {
    const notice = rows.find((row) => row.id === recallId);
    return notice ? [{ level, why, notice }] : [];
  });
});

const home = createSlice({
  name: "home",
  initialState,
  reducers: {},
  extraReducers: (on) => {
    on.addCase(load.fulfilled, (state, { payload }) => {
      Object.assign(state, payload, { ready: true });
    })
      .addCase(check.pending, (state) => {
        state.checking = true;
        state.problem = null;
      })
      .addCase(check.fulfilled, (state, { payload }) => {
        state.checking = false;
        if (payload.silent.length) state.problem = `${payload.silent.join(" and ")} did not answer`;
      })
      .addCase(check.rejected, (state) => {
        state.checking = false;
        state.problem = "Could not reach the agencies";
      });
  },
});

export function createStore(outside: Outside) {
  return configureStore({
    reducer: { home: home.reducer },
    middleware: (defaults) => defaults({ thunk: { extraArgument: outside } }),
  });
}

export type Store = ReturnType<typeof createStore>;
export type State = ReturnType<Store["getState"]>;
export const useStore = useSelector.withTypes<State>();
export const useSend = useDispatch.withTypes<Store["dispatch"]>();

const ORDER = { recalled: 0, look: 1, clear: 2 } as const;

/** What needs a hand comes first, then the newest. */
export function inOrder(items: Item[]): Item[] {
  return [...items].sort((a, b) => ORDER[statusOf(a.matches)] - ORDER[statusOf(b.matches)] || b.id - a.id);
}
