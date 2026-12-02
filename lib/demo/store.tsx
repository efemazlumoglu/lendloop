"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  adminRemoveTool,
  cancelLoan,
  createInitialState,
  createLoan,
  createTool,
  currentUser,
  decideLoan,
  getTool,
  listAllAdmin,
  listAllLoans,
  listBrowse,
  listIncoming,
  listLenders,
  listMine,
  listMyRequests,
  listPublic,
  markReturned,
  me,
  removeTool,
  setTrustedLender,
  signIn,
  signOut,
  updateTool,
  type DemoState,
} from "./engine";
import type { Category, ToolInput } from "@/lib/types";

const STORAGE_KEY = "lendloop.demo.v1";

type Listener = () => void;

function loadState(): DemoState {
  if (typeof window === "undefined") return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    return JSON.parse(raw) as DemoState;
  } catch {
    return createInitialState();
  }
}

let state: DemoState = createInitialState();
let hydrated = false;
const listeners = new Set<Listener>();

function emit() {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  if (!hydrated && typeof window !== "undefined") {
    state = loadState();
    hydrated = true;
  }
  return state;
}

function getServerSnapshot() {
  return state;
}

function update(mutator: (current: DemoState) => DemoState) {
  state = mutator(state);
  emit();
}

export function useDemoState() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

type DemoApi = {
  reset: () => void;
  signIn: (userId: string) => void;
  signOut: () => void;
  createTool: (input: ToolInput) => void;
  updateTool: (toolId: string, input: ToolInput) => void;
  removeTool: (toolId: string) => void;
  adminRemoveTool: (toolId: string) => void;
  createLoan: (toolId: string, startDate: string, endDate: string) => void;
  decideLoan: (loanId: string, status: "approved" | "declined") => void;
  markReturned: (loanId: string) => void;
  cancelLoan: (loanId: string) => void;
  setTrustedLender: (userId: string, trusted: boolean) => void;
};

const DemoApiContext = createContext<DemoApi | null>(null);

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const api = useMemo<DemoApi>(
    () => ({
      reset: () => update(() => createInitialState()),
      signIn: (userId) => update((current) => signIn(current, userId)),
      signOut: () => update((current) => signOut(current)),
      createTool: (input) => update((current) => createTool(current, input)),
      updateTool: (toolId, input) =>
        update((current) => updateTool(current, toolId, input)),
      removeTool: (toolId) => update((current) => removeTool(current, toolId)),
      adminRemoveTool: (toolId) =>
        update((current) => adminRemoveTool(current, toolId)),
      createLoan: (toolId, startDate, endDate) =>
        update((current) => createLoan(current, toolId, startDate, endDate)),
      decideLoan: (loanId, status) =>
        update((current) => decideLoan(current, loanId, status)),
      markReturned: (loanId) => update((current) => markReturned(current, loanId)),
      cancelLoan: (loanId) => update((current) => cancelLoan(current, loanId)),
      setTrustedLender: (userId, trusted) =>
        update((current) => setTrustedLender(current, userId, trusted)),
    }),
    [],
  );

  return <DemoApiContext.Provider value={api}>{children}</DemoApiContext.Provider>;
}

export function useDemoApi() {
  const api = useContext(DemoApiContext);
  if (!api) throw new Error("Demo store is not mounted.");
  return api;
}

export function useDemoQueries() {
  const snapshot = useDemoState();
  const user = currentUser(snapshot);
  const signedIn = Boolean(user);

  const safe = useCallback(
    <T,>(fn: () => T, fallback: T): T => {
      try {
        return fn();
      } catch {
        return fallback;
      }
    },
    [],
  );

  return {
    snapshot,
    user,
    signedIn,
    me: me(snapshot),
    publicTools: listPublic(snapshot),
    browse: signedIn ? safe(() => listBrowse(snapshot), []) : undefined,
    listings: signedIn ? safe(() => listMine(snapshot), []) : undefined,
    requests: signedIn ? safe(() => listMyRequests(snapshot), []) : undefined,
    incoming: signedIn ? safe(() => listIncoming(snapshot), []) : undefined,
    allLoans: user?.role === "admin" ? safe(() => listAllLoans(snapshot), []) : undefined,
    adminListings:
      user?.role === "admin" ? safe(() => listAllAdmin(snapshot), []) : undefined,
    lenders: user?.role === "admin" ? safe(() => listLenders(snapshot), []) : undefined,
    getTool: (toolId: string) => (signedIn ? getTool(snapshot, toolId) : null),
    listBrowse: (category?: Category) =>
      signedIn ? listBrowse(snapshot, category) : [],
  };
}
