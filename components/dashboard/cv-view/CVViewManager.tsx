import React from "react";
import { usePathname } from "next/navigation";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import CVWorkspace from "@/components/dashboard/cv-workspace/CVWorkspace";
import CVGalleryView from "@/components/dashboard/cv-gallery/CVGalleryView";
import { MY_CVS_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import { Box } from "@mui/material";

/**
 * My CVs: the gallery on /dashboard/my-cvs, the focused CV's workspace on
 * /dashboard/my-cvs/[id]. Switching between open CVs is the breadcrumb's
 * menu (`CVSwitcherMenu`).
 */
const CVViewManager: React.FC = () => {
  const pathname = usePathname();
  const { activeDocument } = useActiveDocumentStore();
  const focusedCvId = activeDocument?.type === "cv" ? activeDocument.id : null;

  const isGalleryView = pathname === MY_CVS_PATH;

  return (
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
      {isGalleryView && <CVGalleryView />}
      {/* The focused CV's workspace (keyed, so each CV starts fresh) */}
      {!isGalleryView && focusedCvId && <CVWorkspace key={focusedCvId} cvId={focusedCvId} />}
    </Box>
  );
};

export default CVViewManager;
