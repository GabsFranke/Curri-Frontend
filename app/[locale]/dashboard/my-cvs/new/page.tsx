import NewCvView from "@/components/dashboard/new-cv/NewCvView";

interface PageProps {
  searchParams: Promise<{ postingId?: string | string[]; runId?: string | string[]; templateId?: string | string[] }>;
}

const oneValue = (value: string | string[] | undefined): string | null =>
  typeof value === "string" && value !== "" ? value : null;

/**
 * The New CV page: `/dashboard/my-cvs/new`, or `?postingId=<id>` to start
 * from a saved or scored job (`&runId=<id>`: the run a paste queued for it).
 * `&templateId=<id>` starts with that template chosen. A static segment, so it is never read as the workspace of a CV with the
 * id "new". Each job gets a fresh page (`key`). A server component that reads
 * the query per request: a client page's `searchParams` prop is fixed at build
 * time (`{}`) when the route is prerendered as static.
 */
export default async function NewCvPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const id = oneValue(params.postingId);
  return (
    <NewCvView key={id ?? "paste"} postingId={id} runId={oneValue(params.runId)} templateId={oneValue(params.templateId)} />
  );
}
