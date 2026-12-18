import type { Metadata } from "next";
import Link from "next/link";
import ReportUrlForm from "@/app/components/ReportUrlForm";

export const metadata: Metadata = {
  title: "Page Not Found",
  // Drop the home page's canonical, which the root layout would pass down.
  alternates: {},
};

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl space-y-8 py-12 sm:py-20">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">Page not found</h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Paste a log to analyze it, or{" "}
          <Link href="/" className="link">
            go home
          </Link>
          .
        </p>
      </div>
      <ReportUrlForm />
    </main>
  );
}
