"use client";

import React, { use } from "react";
import NewCvView from "@/components/dashboard/new-cv/NewCvView";

interface PageProps {
  searchParams: Promise<{ postingId?: string | string[] }>;
}

/**
 * The New CV page: `/dashboard/my-cvs/new`, or `?postingId=<id>` to start
 * from a saved or scored job. A static segment, so it is never read as the
 * workspace of a CV with the id "new". Each job gets a fresh page (`key`).
 */
const NewCvPage: React.FC<PageProps> = ({ searchParams }) => {
  const { postingId } = use(searchParams);
  const id = typeof postingId === "string" && postingId !== "" ? postingId : null;
  return <NewCvView key={id ?? "paste"} postingId={id} />;
};

export default NewCvPage;
