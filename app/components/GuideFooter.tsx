import Link from "next/link";
import ReportUrlForm from "./ReportUrlForm";

/** Ends every guide where its advice is used: on a log. */
export default function GuideFooter() {
  return (
    <footer className="space-y-5 border-t border-border pt-8">
      <h2 className="text-heading">Check your own log</h2>
      <ReportUrlForm compact />
      <p className="flex flex-wrap gap-x-5 text-sm">
        <Link href="/guides" className="link inline-flex min-h-9 items-center">
          All guides
        </Link>
        <Link href="/" className="link inline-flex min-h-9 items-center">
          Try ParseForge with an example
        </Link>
      </p>
    </footer>
  );
}
