"use client";

import type { PostHog } from "posthog-js";
import { useEffect, useRef, useState, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  startConsentListener,
  deriveConsentGateOutcome,
  publishConsentGatePath,
} from "@/lib/consent";
import type { ConsentAction } from "@/lib/consent";
import { connectAnalytics, discardWaitingEvents } from "@/lib/analytics";
import { earlyAnswers } from "@/lib/early-request";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "";

// The library is a quarter of the site's JavaScript and nothing on screen needs
// it, so it is fetched once the page is up rather than with the page. That must
// not cost events: `capture()` is a bare early return until `init()` has set the
// SDK's loaded flag, so a call that races ahead of it is silently dropped, not
// queued. Two things rule the race out. The rest of the app captures through
// `lib/analytics.ts`, which holds events until this provider connects it, and
// `PostHogPageView` is handed the client only once it is initialised and the
// consent gate has been applied to it, so the first page view can't come early
// (02.1-DIAGNOSIS.md is what happened when it did).
let loading: Promise<PostHog> | undefined;

/** The next time the browser has nothing better to do. Safari can't say, so it gets a short wait. */
const whenIdle = () =>
  new Promise<void>((done) => {
    if ("requestIdleCallback" in window) requestIdleCallback(() => done(), { timeout: 1000 });
    else setTimeout(done, 200);
  });

async function loadPostHog(): Promise<PostHog> {
  // Starting the library holds up a phone for a good part of a second. On a report that
  // fell just as the answer came in, so let the answer be shown first. One that takes
  // longer than this isn't worth missing a visit for.
  await earlyAnswers(3000);
  await whenIdle();
  const { default: posthog } = await import("posthog-js");
  posthog.init(POSTHOG_KEY, {
    api_host: "/ingest",
    ui_host: "https://us.i.posthog.com",
    person_profiles: "always",
    capture_pageview: false, // manually tracked via PostHogPageView
    capture_pageleave: true,
    // Consent gating (MONY-01): EEA/UK visitors who haven't accepted (or who
    // reject) get memory-only persistence and no cookies. Non-EEA/UK
    // visitors are opted in immediately below, so this global setting can't
    // silently cookie-block them (01-RESEARCH.md Pitfall 1).
    //
    // SDK semantics (diagnosed 2026-09-14, 02.1-DIAGNOSIS.md): under
    // `cookieless_mode: "on_reject"`, a PENDING consent state makes
    // `isOptedOut()` return true, and while opted out `capture()` DISCARDS
    // every event rather than sending it cookieless or queueing it for
    // later. The regression this hotfix fixes was exactly this: capture
    // stayed PENDING forever for any visitor Google's CMP never showed a
    // dialog to, because opt-in previously depended solely on a `__tcfapi`
    // callback that never fires for them. Do not reintroduce a path where a
    // visitor can stay PENDING indefinitely without an explicit opt-in call.
    cookieless_mode: "on_reject",
    // Session replay never auto-starts; it's started explicitly once
    // consent resolves to a full opt-in (below).
    disable_session_recording: true,
    session_recording: {
      // Mask all inputs by default. This masks the report-URL input too, which
      // is an acceptable trade for a privacy-safe default (vs. the previous
      // un-masking that could capture whatever a user typed).
      maskAllInputs: true,
    },
    // Don't capture console logs into replays — they can hoover up anything
    // logged client-side.
    enable_recording_console_log: false,
    // Autocapture clicks, inputs, form submits
    autocapture: true,
    loaded: (ph) => {
      if (process.env.NODE_ENV === "development") ph.debug();
    },
  });
  return posthog;
}

/** `client` is null until the consent gate has been applied to it. */
function PostHogPageView({ client }: { client: PostHog | null }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!client || !pathname) return;
    // A report strips `ref` from its address as it opens, and React hears of that a moment
    // later. This runs again when it does, so wait, or one visit counts as two.
    if (new URLSearchParams(window.location.search).toString() !== searchParams.toString()) return;
    const url = searchParams.toString()
      ? `${pathname}?${searchParams.toString()}`
      : pathname;
    client.capture("$pageview", { $current_url: url });
    // After the page view, so what happened on the page follows it.
    connectAnalytics(client);
  }, [client, pathname, searchParams]);

  return null;
}

export default function PostHogProvider({ children }: { children: React.ReactNode }) {
  const [client, setClient] = useState<PostHog | null>(null);
  const appliedRef = useRef(false);
  // Dedupes outbound consent_resolved/consent_unavailable events by gate
  // path: some CMPs (e.g. Google Funding Choices' "manage consent"
  // re-confirmation flow) can emit a second resolved TCF event for the same
  // visitor. `startConsentListener`'s own `hasResolved` guard only covers
  // its timeout branch, not a repeat non-timeout resolution, so a second
  // identical resolution would otherwise re-fire the same PostHog event and
  // inflate the OPS-01 gate's consent_gate_path counts. Keyed by gate path
  // (not a single boolean) so a genuine decision change (e.g. reject, then
  // later accept via re-confirmation) still gets its own event.
  const capturedGatePathRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let disposeConsentListener: (() => void) | undefined;
    let mounted = true;

    // Alongside the geo lookup, not after it. No key (previews, for one) or a
    // failed load leaves the site without analytics, and nothing to hold for it.
    const posthog = POSTHOG_KEY ? (loading ??= loadPostHog()).catch(() => null) : Promise.resolve(null);

    // Bound with a timeout so a hung request (dropped connection, stalled
    // edge function) can't leave the page view waiting forever — the
    // exact class of bug this hotfix exists to eliminate, just via a
    // stalled request instead of a stuck consent state. AbortSignal.timeout
    // rejects the fetch promise, which the existing `.catch` fail-closed
    // path below already handles.
    fetch("/api/geo", { signal: AbortSignal.timeout(5000) })
      .then((res) => res.json())
      .then((body: unknown) => {
        if (!mounted || appliedRef.current) return;
        // Runtime-validate the parsed body: a malformed-but-valid-JSON
        // response (e.g. a Vercel platform-level failure payload) must fail
        // CLOSED the same as a network error, not silently opt a visitor in
        // via `!undefined === true`.
        const isConsentRegion =
          typeof (body as { isConsentRegion?: unknown } | null)?.isConsentRegion === "boolean"
            ? (body as { isConsentRegion: boolean }).isConsentRegion
            : true;
        applyDecision(isConsentRegion);
      })
      .catch(() => {
        // Fail closed: a network or CSP failure must never opt a European
        // visitor in. Treat it exactly like a consent-region visitor.
        if (!mounted || appliedRef.current) return;
        applyDecision(true);
      });

    // Single executor (D-06): the ONLY place in this file that turns a
    // ConsentGateOutcome into SDK calls. Both the geo path and the TCF path
    // route through it, in a fixed order: register the gate-path property
    // BEFORE opting in, so consent_gate_path is already in the in-memory
    // props bag by the time the first $pageview (or any other event) is
    // captured (D-07); then opt in when the outcome says to; then start
    // replay when the outcome says to; then fire the outcome's event, if any.
    async function applyOutcome(outcome: ReturnType<typeof deriveConsentGateOutcome>) {
      if (!outcome) return;
      // Published first and unconditionally: Phase 4's ad gate (lib/ads.ts)
      // needs the decision whether or not PostHog is active, and has no reason
      // to wait for it to load.
      publishConsentGatePath(outcome.gatePath);

      const ph = await posthog;
      if (!ph) return discardWaitingEvents();
      ph.register({ consent_gate_path: outcome.gatePath });
      if (outcome.optIn) ph.opt_in_capturing({ captureEventName: false });
      if (outcome.startReplay) ph.startSessionRecording();
      if (outcome.event && !capturedGatePathRef.current.has(outcome.gatePath)) {
        capturedGatePathRef.current.add(outcome.gatePath);
        ph.capture(outcome.event, outcome.eventProps);
      }
      if (mounted) setClient(ph);
    }

    function applyDecision(isConsentRegion: boolean) {
      appliedRef.current = true;

      if (!isConsentRegion) {
        // Non-consent-region visitor (D-04): opt in with NO CMP dependency
        // and no __tcfapi involvement whatsoever.
        void applyOutcome(deriveConsentGateOutcome(false, null));
        return;
      }

      // What this visitor did before choosing is not ours to send, whatever
      // they choose.
      discardWaitingEvents();

      // Consent-region visitor (D-05): keep the existing TCF flow exactly as
      // it is today. deriveConsentGateOutcome (lib/consent.ts) now decides
      // which SDK calls fire; this callback only executes the result via the
      // single executor above.
      disposeConsentListener = startConsentListener((action: ConsentAction) => {
        void applyOutcome(deriveConsentGateOutcome(true, action));
        // consent_resolved / consent_unavailable on the reject and timeout
        // paths are dropped by the SDK while the visitor is opted out — that
        // is accepted (D-07); the observability for that gap is the
        // server-side geo_header_missing log plus the Vercel-Analytics-
        // versus-PostHog ratio recorded in the OPS-01 gate.
      });
    }

    return () => {
      mounted = false;
      disposeConsentListener?.();
    };
  }, []);

  return (
    <>
      <Suspense fallback={null}>
        <PostHogPageView client={client} />
      </Suspense>
      {children}
    </>
  );
}
