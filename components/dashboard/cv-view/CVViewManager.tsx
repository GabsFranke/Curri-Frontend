import React from "react";
import { usePathname } from "next/navigation";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import CVTabs from "@/components/dashboard/cv-view/CVTabs";
import CVWorkspace from "@/components/dashboard/cv-workspace/CVWorkspace";
import CVGalleryView from "@/components/dashboard/cv-gallery/CVGalleryView";
import { MY_CVS_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import { Box } from "@mui/material";

const CVViewManager: React.FC = () => {
  const pathname = usePathname();
  const { activeDocument } = useActiveDocumentStore();
  const focusedCvId = activeDocument?.type === "cv" ? activeDocument.id : null;

  // Determine if we're on the All CVs tab based on URL
  const isGalleryView = pathname === MY_CVS_PATH;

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
          bgcolor: "background.default",
        }}
      >
        {/* All CVs Tab Content */}
        {isGalleryView && <CVGalleryView />}

        {/* The focused CV's workspace (keyed, so each CV starts fresh) */}
        {!isGalleryView && focusedCvId && <CVWorkspace key={focusedCvId} cvId={focusedCvId} />}
      </Box>
    </>
  );
};

export default CVViewManager;
