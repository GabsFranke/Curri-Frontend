"use client";

import React, { useEffect } from "react";
import { useCvViewStore } from "@/store/cvViewStore";
import MyCVsView from "@/components/dashboard/views/MyCVsView";

interface PageProps {
  params: Promise<{
    id?: string;
  }>;
}

const MyCvsPage: React.FC<PageProps> = ({ params }) => {
  const { openCvTab, setFocusedCvId } = useCvViewStore();

  useEffect(() => {
    const handleParams = async () => {
      const { id } = await params;
      // This allows for direct navigation to a CV, which opens it in a tab.
      if (id) {
        openCvTab(id);
        setFocusedCvId(id);
      }
    };

    handleParams();
  }, [params, openCvTab, setFocusedCvId]);

  return <MyCVsView />;
};

export default MyCvsPage;
