import React from "react";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import CVTabs from "@/components/features/cv-view/CVTabs";
import CVPreview from "@/components/features/cv-view/CVPreview";
import { useDataInitializer } from "@/hooks/useDataInitializer";

const CVViewManager: React.FC = () => {
  useDataInitializer();
  const { activeDocument } = useActiveDocumentStore();
  const focusedCvId = activeDocument?.type === "cv" ? activeDocument.id : null;

  return (
    <>
      <CVTabs />
      {focusedCvId && <CVPreview cvId={focusedCvId} />}
    </>
  );
};

export default CVViewManager;
