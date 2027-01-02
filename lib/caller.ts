import { createHmac } from "node:crypto";
import { after } from "next/server";
import { cacheAdd } from "./kv-cache";
import { BOT_CALLER_HEADER, clientAddress, isAuthenticatedBotRequest } from "./rate-limit";
import { readSession } from "./session";

// How much of the hour's Warcraft Logs points one caller has had.
//
// A lane says what kind of request may spend (lib/quota.ts). It cannot tell a
// raider from a script that calls itself Chrome, and one of those walking
// report after report emptied the hour by itself. So each caller's answered
// queries are counted too, and past an hour's allowance it waits.
//
// The count has to be shared: a caller's requests land on every server. Each
// server counts in memory and tells Redis in batches, so the cap costs Redis a
// command for every ten queries, not one each. When Redis can't answer, a
// server goes by its own count. That lets more through, and still stops a
// caller that stays on one server.

const HOUR_MS = 60 * 60_000;
/** Queries a server counts for a caller before it tells Redis again. */
const TELL_EVERY = 10;

const SNOWFLAKE = /^\d{17,20}$/;

/**
 * Who a request is from, as far as sharing the hour goes: a signed-in member,
 * the member the Discord bot asks for, or else the address. Undefined when
 * there is nothing to tell callers apart by.
 */
export function callerOf(headers: Headers): string | undefined {
  if (isAuthenticatedBotRequest(headers)) {
    const member = headers.get(BOT_CALLER_HEADER);
    return member && SNOWFLAKE.test(member) ? `discord:${member}` : "discord-bot";
  }
  const session = readSession(headers);
  if (session) return `discord:${session.id}`;
  const address = clientAddress(headers);
  return address ? network(address) : undefined;
}

/**
 * An IPv6 address's /64, which is what one customer is usually given. Counting
 * each address apart would hand a script a fresh allowance for every one of
 * the billions it can use.
 */
function network(address: string): string {
  if (!address.includes(":")) return address;
  const [head, tail] = address.split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const rest = tail ? tail.split(":") : [];
    while (groups.length + rest.length < 8) groups.push("0");
    groups.push(...rest);
  }
  return `${groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "").toLowerCase()).join(":")}::/64`;
}

/**
 * A name for `caller` that is safe to send to analytics: the same all day on
 * every server, different tomorrow, and no way back to the address or the
 * member without the server's own secret.
 */
export function callerTag(caller: string): string {
  const secret = process.env.WCL_CLIENT_SECRET;
  if (!secret) return "untagged";
  const day = new Date().toISOString().slice(0, 10);
  return createHmac("sha256", secret).update(`caller:${day}:${caller}`).digest("hex").slice(0, 8);
}

interface Spend {
  /** Queries every server has had answered for this caller, as far as this one knows. */
  known: number;
  /** Answered here and not yet told to Redis. */
  untold: number;
  /** Whether Redis has been asked about this caller at all. */
  asked: boolean;
  telling: boolean;
}

interface Ledger {
  /** Hours since 1970. A new one starts everybody from nothing. */
  hour: number;
  spends: Map<string, Spend>;
}

// Pages and API routes each load their own copy of this module, and they are
// one server.
const shared = globalThis as typeof globalThis & { parseforgeCallerLedger?: Ledger };

function ledger(): Ledger {
  const hour = Math.floor(Date.now() / HOUR_MS);
  const current = shared.parseforgeCallerLedger;
  if (current?.hour === hour) return current;
  return (shared.parseforgeCallerLedger = { hour, spends: new Map() });
}

/** Counts a query Warcraft Logs answered for `caller`. */
export function noteCallerQuery(caller: string): void {
  const { hour, spends } = ledger();
  let spend = spends.get(caller);
  if (!spend) spends.set(caller, (spend = { known: 0, untold: 0, asked: false, telling: false }));
  spend.known++;
  spend.untold++;

  // The first query asks at once: another server may already have counted
  // this caller past its allowance.
  if (spend.telling || (spend.asked && spend.untold < TELL_EVERY)) return;
  spend.telling = true;
  const tell = () => tellRedis(hour, caller, spend);
  try {
    // Once the response is out, so nobody waits on Redis.
    after(tell);
  } catch {
    // Not inside a request, as in a script.
    void tell();
  }
}

async function tellRedis(hour: number, caller: string, spend: Spend): Promise<void> {
  const mine = spend.untold;
  spend.untold = 0;
  spend.asked = true;
  // It outlives the hour it counts by an hour at most, and is never read again.
  const total = await cacheAdd(`wcl:caller:${hour}:${caller}`, mine, HOUR_MS);
  spend.telling = false;
  // What came in while Redis was answering is not in its total yet. Without an
  // answer this server's own count stands, and the batch is not sent again:
  // Redis is most likely over its own limit.
  if (total !== null) spend.known = Math.max(spend.known, total + spend.untold);
}

/**
 * How long `caller` has to wait, in seconds, once it has had `allowance`
 * queries answered this hour. Null when it can go ahead.
 */
export function callerHasToWait(caller: string, allowance: number): number | null {
  const spend = ledger().spends.get(caller);
  if (!spend || spend.known < allowance) return null;
  return Math.max(1, Math.ceil((HOUR_MS - (Date.now() % HOUR_MS)) / 1000));
}
