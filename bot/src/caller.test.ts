import { afterEach, describe, expect, it, vi } from "vitest";
import { callerOf } from "./util/caller.js";

const user = { id: "111111111111111111" };
const ROLE = "222222222222222222";

afterEach(() => vi.unstubAllEnvs());

describe("callerOf", () => {
  it("finds the supporter role on a cached member and on a plain one", () => {
    vi.stubEnv("SUPPORTER_ROLE_ID", ROLE);
    expect(callerOf({ user, member: { roles: { cache: new Map([[ROLE, {}]]) } } }).supporter).toBe(true);
    expect(callerOf({ user, member: { roles: [ROLE] } }).supporter).toBe(true);
    expect(callerOf({ user, member: { roles: ["333333333333333333"] } }).supporter).toBe(false);
  });

  it("has no supporters outside a server, or until the role is set", () => {
    vi.stubEnv("SUPPORTER_ROLE_ID", ROLE);
    expect(callerOf({ user, member: null })).toEqual({ id: user.id, supporter: false });
    expect(callerOf({ user })).toEqual({ id: user.id, supporter: false });

    vi.stubEnv("SUPPORTER_ROLE_ID", "");
    expect(callerOf({ user, member: { roles: [""] } }).supporter).toBe(false);
  });
});
