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
import BusinessIcon from "@mui/icons-material/Business";

const CVTabs: React.FC = () => {
  const pathname = usePathname();
  const { openCvIds, closeCvTab, clearAllTabs } = useCvViewStore();
  const { activeDocument } = useActiveDocumentStore();
  const focusedCvId = activeDocument?.type === "cv" ? activeDocument.id : null;
  const theme = useTheme();
  const router = useRouter();
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);

  // Determine if we're on the Applications tab based on URL
  const isApplicationsView = pathname === "/dashboard/my-cvs";

  const handleChange = (_event: React.SyntheticEvent, newValue: string) => {
    if (newValue === "applications") {
      // Switch to Applications tab
      router.push("/dashboard/my-cvs");
    } else {
      // Switch to CV tab (newValue is the CV ID)
      router.push(`/dashboard/my-cvs/${newValue}`);
    }
  };

  const handleClearAllClick = () => {
    setConfirmDialogOpen(true);
  };

  const handleClearAllConfirm = () => {
    clearAllTabs();
    router.push("/dashboard/my-cvs");
    setConfirmDialogOpen(false);
  };

  // Determine the current tab value:
  // - "applications" if on /dashboard/my-cvs
  // - focusedCvId if viewing a specific CV
  // - false if neither (shouldn't happen)
  const currentTabValue = isApplicationsView
    ? "applications"
    : focusedCvId || false;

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
          {/* Permanent Applications Tab */}
          <Tab
            label="Applications"
            value="applications"
            icon={<BusinessIcon sx={{ fontSize: 16 }} />}
            iconPosition="start"
            sx={{
              minHeight: theme.spacing(3),
              textTransform: "none",
              fontSize: "0.875rem",
              fontWeight: isApplicationsView ? 600 : 400,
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
                transition: "all 0.2s ease-in-out",
                "&:hover": {
                  backgroundColor: theme.palette.error.main,
                  color: theme.palette.error.contrastText,
                  transform: "scale(1.05)",
                },
              }}
            >
              <DeleteIcon />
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
            Are you sure you want to close all open CV tabs? The Applications
            tab will remain open.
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
