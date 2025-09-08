import React, { useCallback } from "react";
import { useCvViewStore } from "@/store/cvViewStore";
import CVTabs from "@/components/features/cv-view/CVTabs";
import CVPreview from "@/components/features/cv-view/CVPreview";
import { useCvData } from "@/hooks/useCvData";

const CVViewManager: React.FC = () => {
  const { focusedCvId } = useCvViewStore();
  const { cvData, isLoading, error, mutate } = useCvData(focusedCvId);

  const handleRetry = useCallback(async () => {
    await mutate();
  }, [mutate]);

  return (
    <>
      <CVTabs />
      {focusedCvId && (
        <CVPreview
          key={focusedCvId}
          cvData={cvData}
          isLoading={isLoading}
          error={error}
          onRetry={handleRetry}
        />
      )}
    </>
  );
};

export default CVViewManager;
