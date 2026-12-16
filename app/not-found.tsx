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
    <main className="mx-auto max-w-2xl py-20 space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-gradient-gold">Page not found</h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          This page doesn&apos;t exist or has moved. If you came to analyze a raid, paste your log
          below, or go to{" "}
          <Link href="/" className="text-gold-from hover:underline">
            the home page
          </Link>
          .
        </p>
      </div>
      <ReportUrlForm />
    </main>
  );
}
