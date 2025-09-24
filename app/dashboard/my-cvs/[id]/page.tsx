"use client";

import React, { useEffect, use } from "react";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";

interface PageProps {
  params: Promise<{
    id?: string;
  }>;
}

const MyCvsIdPage: React.FC<PageProps> = ({ params }) => {
  const resolvedParams = use(params);
  const { id: cvId } = resolvedParams;
  const { openCvTab, setFocusedCvId } = useCvViewStore();
  const { setActiveDocument } = useActiveDocumentStore();

  useEffect(() => {
    if (cvId) {
      openCvTab(cvId);
      setActiveDocument(cvId, "cv");
      setFocusedCvId(cvId);
    }
  }, [cvId, openCvTab, setActiveDocument, setFocusedCvId]);

  return null;
};

export default MyCvsIdPage;
