"use client";

import React, { useEffect, use } from "react";
import { usePathname } from "@/i18n/navigation";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { getShellRoute } from "@/components/dashboard/shell/shellRoutes";
import TemplateWorkspace from "@/components/dashboard/templates/TemplateWorkspace";

interface PageProps {
  params: Promise<{
    id?: string;
  }>;
}

const TemplateIdPage: React.FC<PageProps> = ({ params }) => {
  const resolvedParams = use(params);
  // After a Curri template's first change the workspace goes on with the copy and
  // only the address changes (history.replaceState), so the address names the
  // template; the route params keep the id the page was first opened with.
  const id = getShellRoute(usePathname()).entityId ?? resolvedParams.id;
  const { setActiveDocument } = useActiveDocumentStore();

  useEffect(() => {
    if (id) {
      setActiveDocument(id, "template");
    }
  }, [id, setActiveDocument]);

  return id ? <TemplateWorkspace templateId={id} /> : null;
};

export default TemplateIdPage;
