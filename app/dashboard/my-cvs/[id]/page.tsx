"use client";

import React, { use } from "react";
import MyCVsView from "@/components/dashboard/views/MyCVsView";
import { notFound } from "next/navigation";
import logger from "@/lib/logger";

interface PageParams {
  id?: string;
}

interface PageProps {
  params: Promise<PageParams>;
}

const MyCvsByIdPage: React.FC<PageProps> = ({ params }) => {
  const resolvedParams = use(params);
  const { id } = resolvedParams;

  if (!id) {
    logger.warn("MyCvsByIdPage: No ID found in params");
    return notFound();
  }

  return <MyCVsView cvId={id} />;
};

export default MyCvsByIdPage;
