import { describe, expect, it } from "vitest";
import {
  adminRemoveTool,
  createInitialState,
  createLoan,
  decideLoan,
  listPublic,
  removeTool,
  setTrustedLender,
  signIn,
} from "../lib/demo/engine";

const maya = "users_maya";
const jordan = "users_jordan";
const sam = "users_sam";

describe("demo engine uses the same policy rules", () => {
  it("keeps owner fields off the public list", () => {
    const tools = listPublic(createInitialState());
    expect(tools.length).toBeGreaterThan(0);
    for (const tool of tools) {
      expect(Object.keys(tool).sort()).toEqual(["category", "name"]);
    }
  });

  it("does not let Jordan delete Maya's circular saw", () => {
    const state = signIn(createInitialState(), jordan);
    expect(() => removeTool(state, "tools_circular-saw")).toThrow(/your own listings/);
  });

  it("does not let Jordan approve a request on Maya's tool", () => {
    const state = signIn(createInitialState(), jordan);
    expect(() => decideLoan(state, "loans_pending-tent", "approved")).toThrow(
      /Only the owner/,
    );
  });

  it("does not let a member mark a trusted lender", () => {
    const state = signIn(createInitialState(), jordan);
    expect(() => setTrustedLender(state, maya, true)).toThrow(/Only an admin/);
  });

  it("lets Sam remove any listing", () => {
    const state = signIn(createInitialState(), sam);
    const next = adminRemoveTool(state, "tools_circular-saw");
    expect(next.tools.find((tool) => tool._id === "tools_circular-saw")?.removedAt).toBeTypeOf(
      "number",
    );
  });

  it("blocks borrowing your own tool", () => {
    const state = signIn(createInitialState(), maya);
    expect(() =>
      createLoan(state, "tools_circular-saw", "2099-01-01", "2099-01-03"),
    ).toThrow(/you listed/);
  });
});
