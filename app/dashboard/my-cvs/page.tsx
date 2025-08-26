"use client";

import React, { useEffect } from "react";
import { useCvViewStore } from "@/store/cvViewStore";
import MyCVsView from "@/components/dashboard/views/MyCVsView";

interface PageParams {
  id?: string;
}

interface PageProps {
  params: PageParams;
}

const MyCvsPage: React.FC<PageProps> = ({ params }) => {
  const { id } = params;
  const { openCvTab, setFocusedCvId } = useCvViewStore();

  useEffect(() => {
    // This allows for direct navigation to a CV, which opens it in a tab.
    if (id) {
      openCvTab(id);
      setFocusedCvId(id);
    }
  }, [id, openCvTab, setFocusedCvId]);

  return <MyCVsView />;
};

export default MyCvsPage;
