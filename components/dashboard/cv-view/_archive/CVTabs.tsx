import React, { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import {
  Box,
  Tabs,
  Tab,
  IconButton,
  Tooltip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Button,
} from "@mui/material";
import CVTab from "./CVTab";
import { useTheme } from "@mui/material/styles";
import DeleteIcon from "@mui/icons-material/Delete";
import GridViewIcon from "@mui/icons-material/GridView";
import { MY_CVS_PATH, cvPath } from "@/components/dashboard/cv-management/cvRoutes";

const CVTabs: React.FC = () => {
  const pathname = usePathname();
  const { openCvIds, closeCvTab, clearAllTabs } = useCvViewStore();
  const { activeDocument } = useActiveDocumentStore();
  const focusedCvId = activeDocument?.type === "cv" ? activeDocument.id : null;
  const theme = useTheme();
  const router = useRouter();
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);

  // Determine if we're on the All CVs tab based on URL
  const isGalleryView = pathname === MY_CVS_PATH;

  const handleChange = (_event: React.SyntheticEvent, newValue: string) => {
    if (newValue === "gallery") {
      // Switch to All CVs tab
      router.push(MY_CVS_PATH);
    } else {
      // Switch to CV tab (newValue is the CV ID)
      router.push(cvPath(newValue));
    }
  };

  const handleClearAllClick = () => {
    setConfirmDialogOpen(true);
  };

  const handleClearAllConfirm = () => {
    clearAllTabs();
    router.push(MY_CVS_PATH);
    setConfirmDialogOpen(false);
  };

  // Determine the current tab value:
  // - "gallery" if on /dashboard/my-cvs
  // - focusedCvId if viewing a specific CV
  // - false if neither (shouldn't happen)
  const currentTabValue = isGalleryView ? "gallery" : focusedCvId || false;

  // A row with All CVs alone switches to nothing: it shows once a CV has a tab.
  if (openCvIds.length === 0) return null;

  return (
    <>
      <Box
        sx={{
          borderBottom: 1,
          borderColor: "divider",
          display: "flex",
          alignItems: "center",
        }}
      >
        <Tabs
          value={currentTabValue}
          onChange={handleChange}
          aria-label="CV tabs"
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          sx={{
            flex: 1,
            height: theme.spacing(3),
            "& .MuiTabs-indicator": {
              backgroundColor: theme.palette.primary.main,
            },
          }}
        >
          {/* Permanent All CVs Tab */}
          <Tab
            label="All CVs"
            value="gallery"
            icon={<GridViewIcon fontSize="inherit" />}
            iconPosition="start"
            sx={{
              minHeight: theme.spacing(3),
              textTransform: "none",
              typography: "body2",
              fontWeight: isGalleryView ? 600 : 400,
              px: 2,
              "& .MuiTab-iconWrapper": {
                marginRight: 0.5,
              },
            }}
          />

          {/* CV Preview Tabs */}
          {openCvIds.map((cvId) => (
            <CVTab key={cvId} cvId={cvId} value={cvId} onClose={closeCvTab} />
          ))}
        </Tabs>

        {openCvIds.length > 0 && (
          <Tooltip title="Close All CV Tabs">
            <IconButton
              onClick={handleClearAllClick}
              size="small"
              sx={{
                mx: 1,
                color: theme.palette.text.secondary,
                "&:hover": { color: theme.palette.error.text },
              }}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      <Dialog
        open={confirmDialogOpen}
        onClose={() => setConfirmDialogOpen(false)}
      >
        <DialogTitle>Confirm Close All Tabs</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to close all open CV tabs? The All CVs tab
            will remain open.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleClearAllConfirm} color="primary">
            Close All
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default CVTabs;
