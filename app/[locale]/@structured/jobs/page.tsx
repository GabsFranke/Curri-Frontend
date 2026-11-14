import { boardBreadcrumb, boardCollectionPage } from "@/app/[locale]/jobs/boardSeo";
import { serializeJsonLd } from "@/lib/jobs/jobUtils";
import JsonLdScript from "../JsonLdScript";

/**
 * schema.org CollectionPage and BreadcrumbList (Home > Jobs) for the job
 * board (`/jobs`), rendered by the root layout outside `RootLayoutClient` so
 * they are in the server HTML. No JobPosting on the list: an indexable
 * job's own page has it.
 */
export default function JobBoardStructuredData() {
  return (
    <>
      <JsonLdScript json={serializeJsonLd(boardCollectionPage())} />
      <JsonLdScript json={serializeJsonLd(boardBreadcrumb())} />
    </>
  );
}
