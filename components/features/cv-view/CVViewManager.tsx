import React, { useCallback } from "react";
import { useCvViewStore } from "@/store/cvViewStore";
import CVTabs from "@/components/features/cv-view/CVTabs";
import CVPreview from "@/components/features/cv-view/CVPreview";
import { useCvData } from "@/hooks/useCvData";

const CVViewManager: React.FC = () => {
  const { focusedCvId } = useCvViewStore();
  const {
    cvData,
    isLoading,
    error,
    mutate,
    finalizeCv,
    downloadCv,
    toggleFavorite,
    duplicateCv,
    archiveCv,
    deleteCv,
    isFinalizing,
    isPerformingAction
  } = useCvData(focusedCvId);

  const handleRetry = useCallback(async () => {
    await mutate();
  }, [mutate]);

  return (
    <>
      <CVTabs />
      {focusedCvId && (
        <CVPreview
          cvData={cvData}
          isLoading={isLoading}
          error={error}
          onFinalize={finalizeCv}
          onDownload={downloadCv}
          onToggleFavorite={toggleFavorite}
          onDuplicate={duplicateCv}
          onArchive={archiveCv}
          onDelete={deleteCv}
          isFinalizing={isFinalizing}
          isPerformingAction={isPerformingAction}
          onRetry={handleRetry}
        />
      )}
    </>
  );
};

export default CVViewManager;
