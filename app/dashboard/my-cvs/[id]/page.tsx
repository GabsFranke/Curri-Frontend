"use client";

import React, { useEffect, use } from "react";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import CVViewManager from "@/components/features/cv-view/CVViewManager";

interface PageProps {
  params: Promise<{
    id?: string;
  }>;
}

const MyCvsIdPage: React.FC<PageProps> = ({ params }) => {
  const resolvedParams = use(params);
  const { openCvTab } = useCvViewStore();
  const { setActiveDocument } = useActiveDocumentStore();

  useEffect(() => {
    const { id } = resolvedParams;
    if (id) {
      openCvTab(id);
      setActiveDocument(id, "cv");
    }
  }, [resolvedParams, openCvTab, setActiveDocument]);

  return <CVViewManager />;
};

export default MyCvsIdPage;
