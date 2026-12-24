import { Skeleton } from "@/components/ui/skeleton";

/** The shape of a page while its content loads: a title, a row of filters and lines of a table. */
export function SectionLoader() {
  return (
    <div className="flex flex-col gap-4" aria-busy>
      <Skeleton className="h-9 w-48" />
      <div className="flex gap-2">
        <Skeleton className="h-9 w-full md:w-64" />
        <Skeleton className="h-9 w-40 max-md:hidden" />
        <Skeleton className="h-9 w-40 max-md:hidden" />
      </div>
      <div className="flex flex-col gap-2.5 pt-2">
        {Array.from({ length: 9 }, (_, index) => (
          <Skeleton key={index} className="h-9 w-full max-md:h-20" />
        ))}
      </div>
    </div>
  );
}
