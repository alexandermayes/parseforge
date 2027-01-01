import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchJson, postJson } from "./api-error";
import { earlyAnswers, earlyRequestScript, type EarlyRequest } from "./early-request";

const fetchMock = vi.fn<typeof fetch>();
const RAID: EarlyRequest = { url: "/api/raid-overview", body: { reportCode: "ZjKgNYxVcAqR8pGJ", fightId: 23 } };

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => Response.json({ answer: fetchMock.mock.calls.length }));
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("earlyRequests", undefined);
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

/** What the browser does with the script tag. */
const runInPage = (request: EarlyRequest) => new Function(earlyRequestScript(request))();

describe("an early request", () => {
  it("answers the call that would have been made, without a second request", async () => {
    runInPage(RAID);
    expect(await postJson(RAID.url, RAID.body)).toEqual({ answer: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const early = fetchMock.mock.calls[0];
    await postJson(RAID.url, RAID.body, new AbortController().signal);
    const late = fetchMock.mock.calls[1];
    expect({ ...early[1], signal: null }).toEqual({ ...late[1], signal: null });
    expect(early[0]).toBe(late[0]);
  });

  it("is used once, so Refresh asks again", async () => {
    runInPage(RAID);
    await postJson(RAID.url, RAID.body);
    expect(await postJson(RAID.url, RAID.body)).toEqual({ answer: 2 });
  });

  it("is not used for another pull", async () => {
    runInPage(RAID);
    await postJson(RAID.url, { reportCode: "ZjKgNYxVcAqR8pGJ", fightId: 24 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("works for a GET", async () => {
    runInPage({ url: "/api/guild?name=Sage" });
    expect(await fetchJson("/api/guild?name=Sage")).toEqual({ answer: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("is sent once when the script is in the page twice", () => {
    runInPage(RAID);
    runInPage(RAID);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports a failure to the caller as a request of its own would", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    runInPage(RAID);
    await expect(postJson(RAID.url, RAID.body)).rejects.toMatchObject({ kind: "offline" });
  });

  it("stops when the caller stops", async () => {
    runInPage(RAID);
    const controller = new AbortController();
    const answer = postJson(RAID.url, RAID.body, controller.signal);
    controller.abort();
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await answer;
  });

  it("can't be broken out of by a name from the address bar", () => {
    const script = earlyRequestScript({ url: "/api/guild?name=</script><script>alert(1)</script>" });
    expect(script).not.toContain("<");
    runInPage({ url: "/x</script>" });
    expect(fetchMock.mock.calls[0][0]).toBe("/x</script>");
  });
});

describe("waiting for the page's answers", () => {
  const settled = async (wait: Promise<void>) => {
    let done = false;
    void wait.then(() => (done = true));
    await new Promise((r) => setTimeout(r, 5));
    return done;
  };

  it("is over at once on a page that asked for nothing", async () => {
    expect(await settled(earlyAnswers(60_000))).toBe(true);
  });

  it("lasts until the answer is in, whoever took it", async () => {
    let answer: (response: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise((r) => (answer = r)));
    runInPage(RAID);
    const shown = postJson(RAID.url, RAID.body);
    const wait = earlyAnswers(60_000);
    expect(await settled(wait)).toBe(false);
    answer(Response.json({}));
    await shown;
    expect(await settled(wait)).toBe(true);
  });

  it("is over when the request fails, or takes longer than the limit", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    runInPage(RAID);
    expect(await settled(earlyAnswers(60_000))).toBe(true);

    fetchMock.mockReturnValue(new Promise(() => {}));
    runInPage({ url: "/api/guild?name=Sage" });
    expect(await settled(earlyAnswers(1))).toBe(true);
  });
});
