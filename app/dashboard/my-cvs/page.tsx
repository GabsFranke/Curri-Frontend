"use client";

import React from "react";
import MyCVsView from "@/components/dashboard/views/MyCVsView";

/**
 * MyCVs Root Page
 *
 * Shows the Applications tab by default when visiting /dashboard/my-cvs
 */
const MyCvsPage: React.FC = () => {
  return <MyCVsView />;
};

export default MyCvsPage;
