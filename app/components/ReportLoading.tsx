import { Skeleton } from "@/components/ui/skeleton";
import { LOADING_NOTES } from "@/lib/loading-notes";
import ForgeLoading from "./ForgeLoading";
import { RosterSkeleton, StageSkeleton } from "./Skeletons";

/** Under the tabs, until the report says which bosses and raiders it has. */
export function ReportBodyLoading() {
  return (
    <div className="space-y-5">
      <StageSkeleton>
        <ForgeLoading notes={LOADING_NOTES.report} slow="Still working. Big logs take a while.">
          Opening the log.
        </ForgeLoading>
      </StageSkeleton>
      <RosterSkeleton />
    </div>
  );
}

const TABS = ["Raid", "Player", "Buff & gear audit"];

/**
 * A report while the server is still asking Warcraft Logs for it. Everything sits
 * where `AnalyzeClient` puts it, so the report arrives without a jump. No ads
 * here: AdSense doesn't allow them on a loading screen.
 */
export default function ReportLoading() {
  return (
    <main className="space-y-3 py-4 sm:space-y-4 sm:py-5">
      <div aria-hidden className="space-y-1">
        <div className="flex h-9 items-center">
          <Skeleton className="h-7 w-64 max-w-full" />
        </div>
        <Skeleton className="h-5 w-48" />
      </div>
      <div className="flex flex-col gap-4 sm:gap-5">
        <div
          aria-hidden
          className="flex text-sm max-lg:flex-col max-lg:gap-4 sm:max-lg:gap-5 lg:h-15 lg:justify-between lg:gap-8 lg:border-b lg:border-border"
        >
          <div className="flex shrink-0 gap-1 max-lg:border-b max-lg:border-border">
            {TABS.map((tab) => (
              <span
                key={tab}
                className="inline-flex h-11 items-center px-3 font-medium whitespace-nowrap text-muted-foreground lg:h-full"
              >
                {tab}
              </span>
            ))}
          </div>
          <div className="flex h-15 items-center max-lg:-mt-3 lg:w-full lg:max-w-3xl lg:justify-end">
            <Skeleton className="h-11 w-full lg:max-w-sm" />
          </div>
        </div>
        <ReportBodyLoading />
      </div>
    </main>
  );
}
