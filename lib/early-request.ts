/**
 * A page's first request for data, sent by a script in its HTML. The component that wants
 * the answer can't ask before the page's JavaScript has loaded and started, which on a
 * phone is seconds after the HTML arrived. `fetchJson` hands the answer over to the first
 * caller who asks for the same thing.
 */
export interface EarlyRequest {
  url: string;
  /** Sent as a POST. A GET has none. */
  body?: unknown;
}

interface Started {
  response: Promise<Response>;
  abort: () => void;
  taken?: boolean;
}

declare global {
  interface Window {
    earlyRequests?: Record<string, Started>;
  }
}

/** How our API is sent JSON. Shared, so a request sent early is the one that would have been sent. */
export function jsonPost(body: unknown) {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

const keyOf = (url: string, body: unknown) => (typeof body === "string" ? `${url} ${body}` : url);

/** The script that sends it. */
export function earlyRequestScript({ url, body }: EarlyRequest): string {
  const init = body === undefined ? {} : jsonPost(body);
  const args = [keyOf(url, "body" in init ? init.body : undefined), url, init]
    // A guild's name comes from the address bar, and `</script>` would end the script.
    .map((arg) => JSON.stringify(arg).replaceAll("<", "\\u003c"))
    .join();
  return (
    "(function(key,url,init){" +
    "var sent=window.earlyRequests=window.earlyRequests||{},c=new AbortController();" +
    "if(sent[key])return;" +
    "init.signal=c.signal;" +
    "var response=fetch(url,init);" +
    // Whoever takes it handles a failure. Until then nobody is listening for one.
    "response.catch(function(){});" +
    "sent[key]={response:response,abort:function(){c.abort()}}" +
    `})(${args})`
  );
}

/** The answer to this same request if the page already sent it. Only once: asking again is a new request. */
export function takeEarlyRequest(url: string, init?: RequestInit): Promise<Response> | undefined {
  if (typeof window === "undefined" || !window.earlyRequests) return undefined;
  const key = keyOf(url, init?.body);
  const started = window.earlyRequests[key];
  if (!started || started.taken) return undefined;

  started.taken = true;
  if (init?.signal?.aborted) started.abort();
  init?.signal?.addEventListener("abort", started.abort, { once: true });
  return started.response;
}

/** Resolves once every answer the page asked for in its HTML is in, or after `limitMs`. At once if it asked for none. */
export async function earlyAnswers(limitMs: number): Promise<void> {
  const responses = Object.values(window.earlyRequests ?? {}).map(({ response }) => response);
  if (responses.length === 0) return;
  await Promise.race([Promise.allSettled(responses), new Promise((done) => setTimeout(done, limitMs))]);
}
