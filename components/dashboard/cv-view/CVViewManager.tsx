import React from "react";
import dynamic from "next/dynamic";
import { usePathname } from "@/i18n/navigation";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { MY_CVS_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import { Box } from "@mui/material";

// Each loads on first use: the gallery route never needs the editor, nor the editor the gallery.
// The pane keeps the page's background while the chunk arrives.
const PaneLoading = () => <Box sx={{ flex: 1, bgcolor: "background.default" }} />;
const CVWorkspace = dynamic(() => import("@/components/dashboard/cv-workspace/CVWorkspace"), { ssr: false, loading: PaneLoading });
const CVGalleryView = dynamic(() => import("@/components/dashboard/cv-gallery/CVGalleryView"), { ssr: false, loading: PaneLoading });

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
