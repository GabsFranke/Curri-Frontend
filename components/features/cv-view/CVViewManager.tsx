import React from "react";
import { useCvViewStore } from "@/store/cvViewStore";
import CVTabs from "@/components/features/cv-view/CVTabs";
import CVPreview from "@/components/features/cv-view/CVPreview";

const CVViewManager: React.FC = () => {
  const { focusedCvId } = useCvViewStore();

  return (
    <>
      <CVTabs />
      {focusedCvId && <CVPreview key={focusedCvId} cvId={focusedCvId} />}
    </>
  );
};

export default CVViewManager;
