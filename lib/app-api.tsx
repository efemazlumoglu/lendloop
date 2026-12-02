"use client";

import { useMutation, useQuery } from "convex/react";
import { useConvexAuth } from "convex/react";
import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { api } from "@/convex/_generated/api";
import { DEMO_MODE } from "@/lib/config";
import { useDemoApi, useDemoQueries } from "@/lib/demo/store";
import type {
  AdminListing,
  BrowseTool,
  Category,
  LenderRow,
  LoanView,
  Me,
  MyListing,
  PublicTool,
  ToolDetail,
  ToolInput,
} from "@/lib/types";

export type AppApi = {
  demoMode: boolean;
  ready: boolean;
  signedIn: boolean;
  me: Me | null | undefined;
  neighbors: { _id: string; firstName: string; role: Me["role"] }[];
  publicTools: PublicTool[] | undefined;
  browse: BrowseTool[] | undefined;
  listings: MyListing[] | undefined;
  requests: LoanView[] | undefined;
  incoming: LoanView[] | undefined;
  allLoans: LoanView[] | undefined;
  adminListings: AdminListing[] | undefined;
  lenders: LenderRow[] | undefined;
  getTool: (toolId: string) => ToolDetail | null | undefined;
  signIn: (userId?: string) => void;
  signOut: () => void;
  createTool: (input: ToolInput) => Promise<void>;
  updateTool: (toolId: string, input: ToolInput) => Promise<void>;
  removeTool: (toolId: string) => Promise<void>;
  adminRemoveTool: (toolId: string) => Promise<void>;
  createLoan: (
    toolId: string,
    startDate: string,
    endDate: string,
  ) => Promise<void>;
  decideLoan: (loanId: string, status: "approved" | "declined") => Promise<void>;
  markReturned: (loanId: string) => Promise<void>;
  cancelLoan: (loanId: string) => Promise<void>;
  setTrustedLender: (userId: string, trusted: boolean) => Promise<void>;
  seed: () => Promise<void>;
};

const AppApiContext = createContext<AppApi | null>(null);

function DemoAppApiProvider({ children }: { children: ReactNode }) {
  const demo = useDemoApi();
  const queries = useDemoQueries();

  const value = useMemo<AppApi>(
    () => ({
      demoMode: true,
      ready: true,
      signedIn: queries.signedIn,
      me: queries.me,
      neighbors: queries.snapshot.users.map((user) => ({
        _id: user._id,
        firstName: user.firstName,
        role: user.role,
      })),
      publicTools: queries.publicTools,
      browse: queries.browse,
      listings: queries.listings,
      requests: queries.requests,
      incoming: queries.incoming,
      allLoans: queries.allLoans,
      adminListings: queries.adminListings,
      lenders: queries.lenders,
      getTool: queries.getTool,
      signIn: (userId) => demo.signIn(userId ?? "users_jordan"),
      signOut: () => demo.signOut(),
      createTool: async (input) => {
        demo.createTool(input);
      },
      updateTool: async (toolId, input) => {
        demo.updateTool(toolId, input);
      },
      removeTool: async (toolId) => {
        demo.removeTool(toolId);
      },
      adminRemoveTool: async (toolId) => {
        demo.adminRemoveTool(toolId);
      },
      createLoan: async (toolId, startDate, endDate) => {
        demo.createLoan(toolId, startDate, endDate);
      },
      decideLoan: async (loanId, status) => {
        demo.decideLoan(loanId, status);
      },
      markReturned: async (loanId) => {
        demo.markReturned(loanId);
      },
      cancelLoan: async (loanId) => {
        demo.cancelLoan(loanId);
      },
      setTrustedLender: async (userId, trusted) => {
        demo.setTrustedLender(userId, trusted);
      },
      seed: async () => {
        demo.reset();
      },
    }),
    [demo, queries],
  );

  return <AppApiContext.Provider value={value}>{children}</AppApiContext.Provider>;
}

function LiveAppApiProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const me = useQuery(api.users.me);
  const publicTools = useQuery(api.tools.listPublic);
  const browse = useQuery(api.tools.list, isAuthenticated ? {} : "skip");
  const listings = useQuery(api.tools.listMine, isAuthenticated ? {} : "skip");
  const requests = useQuery(api.loans.listMine, isAuthenticated ? {} : "skip");
  const incoming = useQuery(api.loans.listIncoming, isAuthenticated ? {} : "skip");
  const allLoans = useQuery(
    api.loans.listAll,
    isAuthenticated && me?.role === "admin" ? {} : "skip",
  );
  const adminListings = useQuery(
    api.tools.listAllAdmin,
    isAuthenticated && me?.role === "admin" ? {} : "skip",
  );
  const lenders = useQuery(
    api.users.listLenders,
    isAuthenticated && me?.role === "admin" ? {} : "skip",
  );

  const ensure = useMutation(api.users.ensure);
  const createToolMut = useMutation(api.tools.create);
  const updateToolMut = useMutation(api.tools.update);
  const removeToolMut = useMutation(api.tools.remove);
  const adminRemoveMut = useMutation(api.tools.adminRemove);
  const createLoanMut = useMutation(api.loans.create);
  const decideMut = useMutation(api.loans.decide);
  const returnedMut = useMutation(api.loans.markReturned);
  const cancelMut = useMutation(api.loans.cancel);
  const trustedMut = useMutation(api.users.setTrustedLender);
  const seedMut = useMutation(api.seed.run);

  const value = useMemo<AppApi>(
    () => ({
      demoMode: false,
      ready: !isLoading,
      signedIn: isAuthenticated,
      me,
      neighbors: [],
      publicTools,
      browse,
      listings,
      requests,
      incoming,
      allLoans,
      adminListings,
      lenders,
      getTool: () => null,
      signIn: () => undefined,
      signOut: () => undefined,
      createTool: async (input) => {
        await ensure();
        await createToolMut(input);
      },
      updateTool: async (toolId, input) => {
        await updateToolMut({ toolId: toolId as never, ...input });
      },
      removeTool: async (toolId) => {
        await removeToolMut({ toolId: toolId as never });
      },
      adminRemoveTool: async (toolId) => {
        await adminRemoveMut({ toolId: toolId as never });
      },
      createLoan: async (toolId, startDate, endDate) => {
        await ensure();
        await createLoanMut({ toolId: toolId as never, startDate, endDate });
      },
      decideLoan: async (loanId, status) => {
        await decideMut({ loanId: loanId as never, status });
      },
      markReturned: async (loanId) => {
        await returnedMut({ loanId: loanId as never });
      },
      cancelLoan: async (loanId) => {
        await cancelMut({ loanId: loanId as never });
      },
      setTrustedLender: async (userId, trusted) => {
        await trustedMut({ userId: userId as never, trusted });
      },
      seed: async () => {
        await seedMut();
      },
    }),
    [
      adminListings,
      adminRemoveMut,
      allLoans,
      browse,
      cancelMut,
      createLoanMut,
      createToolMut,
      decideMut,
      ensure,
      incoming,
      isAuthenticated,
      isLoading,
      lenders,
      listings,
      me,
      publicTools,
      removeToolMut,
      requests,
      returnedMut,
      seedMut,
      trustedMut,
      updateToolMut,
    ],
  );

  return <AppApiContext.Provider value={value}>{children}</AppApiContext.Provider>;
}

export function AppApiProvider({ children }: { children: ReactNode }) {
  if (DEMO_MODE) return <DemoAppApiProvider>{children}</DemoAppApiProvider>;
  return <LiveAppApiProvider>{children}</LiveAppApiProvider>;
}

export function useAppApi() {
  const value = useContext(AppApiContext);
  if (!value) throw new Error("App API is not mounted.");
  return value;
}

export function useToolDetail(toolId: string): ToolDetail | null | undefined {
  const demo = DEMO_MODE;
  const live = useQuery(
    api.tools.get,
    demo || !toolId ? "skip" : { toolId: toolId as never },
  );
  const queries = useDemoQueriesSafe();
  if (demo) return queries?.getTool(toolId) ?? null;
  return live;
}

function useDemoQueriesSafe() {
  try {
    return useDemoQueries();
  } catch {
    return null;
  }
}

export type { Category };
