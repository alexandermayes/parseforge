import ReportUrlForm from "./ReportUrlForm";

/** Ends every guide where its advice is used: on a log. */
export default function GuideFooter() {
  return (
    <footer className="space-y-5 border-t border-border pt-8">
      <h2 className="text-heading">Check your own log</h2>
      <ReportUrlForm />
    </footer>
  );
}
