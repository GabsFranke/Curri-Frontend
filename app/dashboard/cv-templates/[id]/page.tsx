"use client";

import React, { useEffect, use } from "react";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import CVTemplatesView from "@/components/dashboard/views/CVTemplatesView";

interface PageProps {
  params: Promise<{
    id?: string;
  }>;
}

const TemplateIdPage: React.FC<PageProps> = ({ params }) => {
  const resolvedParams = use(params);
  const { setActiveDocument } = useActiveDocumentStore();

  useEffect(() => {
    const { id } = resolvedParams;
    if (id) {
      setActiveDocument(id, "template");
    }
  }, [resolvedParams, setActiveDocument]);

  return <CVTemplatesView />;
};

export default TemplateIdPage;
