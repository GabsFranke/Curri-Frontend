"use client";

import React, { use } from "react";
import { notFound } from "next/navigation";
import logger from "@/lib/logger";
import { getDynamicViewComponents } from "@/components/dashboard/dashboard.config";

const viewComponents = getDynamicViewComponents();

interface PageParams {
  view: string;
}

export default function DashboardDynamicViewPage({
  params,
}: {
  params: Promise<PageParams>;
}) {
  const resolvedParams: PageParams = use(params);
  const viewSlug = resolvedParams.view?.toLowerCase();

  if (!viewSlug) {
    logger.warn("DashboardDynamicViewPage: viewSlug is missing from params", {
      params: resolvedParams,
    });
    return notFound();
  }

  const ViewComponent = viewComponents[viewSlug];

  if (!ViewComponent || viewSlug === "cv-generator") {
    logger.warn(
      `DashboardDynamicViewPage: No component found for viewSlug or view is deprecated: ${viewSlug}`
    );
    return notFound();
  }

  logger.debug(
    `DashboardDynamicViewPage: Rendering component for viewSlug: ${viewSlug}`
  );
  return <ViewComponent />;
}
