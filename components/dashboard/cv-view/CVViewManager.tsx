import React from "react";
import { usePathname } from "next/navigation";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import CVTabs from "@/components/dashboard/cv-view/CVTabs";
import CVPreview from "@/components/dashboard/cv-view/CVPreview";
import { CVManagementView } from "@/components/dashboard/cv-management";
import { Box } from "@mui/material";

const CVViewManager: React.FC = () => {
  const pathname = usePathname();
  const { activeDocument } = useActiveDocumentStore();
  const focusedCvId = activeDocument?.type === "cv" ? activeDocument.id : null;

  // Determine if we're on the Applications tab based on URL
  const isApplicationsView = pathname === "/dashboard/my-cvs";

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
          backgroundColor: "#ffffff",
        }}
      >
        {/* Applications Tab Content */}
        {isApplicationsView && <CVManagementView />}

        {/* CV Preview - Only render focused CV */}
        {!isApplicationsView && focusedCvId && (
          <CVPreview cvId={focusedCvId} isFocused={true} />
        )}
      </Box>
    </>
  );
};

export default CVViewManager;
