"use client";

import React, { useEffect, use } from "react";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import TemplateWorkspace from "@/components/dashboard/templates/TemplateWorkspace";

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

  // Keyed by the id: a template's copy opens as a fresh workspace.
  return resolvedParams.id ? <TemplateWorkspace key={resolvedParams.id} templateId={resolvedParams.id} /> : null;
};

export default TemplateIdPage;
