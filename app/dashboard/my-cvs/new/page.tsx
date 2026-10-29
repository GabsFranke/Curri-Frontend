"use client";

import React, { use } from "react";
import NewCvView from "@/components/dashboard/new-cv/NewCvView";

interface PageProps {
  searchParams: Promise<{ postingId?: string | string[]; runId?: string | string[] }>;
}

const oneValue = (value: string | string[] | undefined): string | null =>
  typeof value === "string" && value !== "" ? value : null;

/**
 * The New CV page: `/dashboard/my-cvs/new`, or `?postingId=<id>` to start
 * from a saved or scored job (`&runId=<id>`: the run a paste queued for it).
 * A static segment, so it is never read as the workspace of a CV with the
 * id "new". Each job gets a fresh page (`key`).
 */
const NewCvPage: React.FC<PageProps> = ({ searchParams }) => {
  const params = use(searchParams);
  const id = oneValue(params.postingId);
  return <NewCvView key={id ?? "paste"} postingId={id} runId={oneValue(params.runId)} />;
};

export default NewCvPage;
