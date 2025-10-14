import React from "react";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useCvViewStore } from "@/store/cvViewStore";
import CVTabs from "@/components/dashboard/cv-view/CVTabs";
import CVPreview from "@/components/dashboard/cv-view/CVPreview";
import { Box } from "@mui/material";

const CVViewManager: React.FC = () => {
  const { activeDocument } = useActiveDocumentStore();
  const { openCvIds } = useCvViewStore();
  const focusedCvId = activeDocument?.type === "cv" ? activeDocument.id : null;

  return (
    <>
      <CVTabs />
      <Box
        component="main"
        sx={{
          flex: 1,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {openCvIds.map((cvId) => (
          <Box
            component="main"
            key={cvId}
            sx={{
              display: cvId === focusedCvId ? "flex" : "none",
              flexGrow: 1,
            }}
          >
            {focusedCvId && (
              <CVPreview cvId={cvId} isFocused={cvId === focusedCvId} />
            )}
          </Box>
        ))}
      </Box>
    </>
  );
};

export default CVViewManager;
