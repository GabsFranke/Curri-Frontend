import React from "react";
import { useCvViewStore } from "@/store/cvViewStore";
import CVTabs from "@/components/features/cv-view/CVTabs";
import CVPreview from "@/components/features/cv-view/CVPreview";
import { useCvData } from "@/hooks/useCvData";

const CVViewManager: React.FC = () => {
  const { focusedCvId } = useCvViewStore();
  const { cvData, isLoading, error } = useCvData(focusedCvId);

  return (
    <>
      <CVTabs />
      {focusedCvId && (
        <CVPreview cvData={cvData} isLoading={isLoading} error={error} />
      )}
    </>
  );
};

export default CVViewManager;
