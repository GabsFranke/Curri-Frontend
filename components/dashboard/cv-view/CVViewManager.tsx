import React from "react";
import { usePathname } from "next/navigation";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useCvViewStore } from "@/store/cvViewStore";
import CVTabs from "@/components/dashboard/cv-view/CVTabs";
import CVPreview from "@/components/dashboard/cv-view/CVPreview";
import { CVManagementView } from "@/components/dashboard/cv-management";
import { Box } from "@mui/material";

const CVViewManager: React.FC = () => {
  const pathname = usePathname();
  const { activeDocument } = useActiveDocumentStore();
  const { openCvIds } = useCvViewStore();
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
        }}
      >
        {/* Applications Tab Content */}
        <Box
          sx={{
            display: isApplicationsView ? "flex" : "none",
            flexGrow: 1,
            flexDirection: "column",
          }}
        >
          <CVManagementView />
        </Box>

        {/* CV Preview Tabs - Only render when NOT on Applications view */}
        {!isApplicationsView &&
          openCvIds.map((cvId) => (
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
