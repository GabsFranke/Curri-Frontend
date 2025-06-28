"use client";

import React, { useState, useEffect } from "react";
import {
  Box,
  Drawer,
  IconButton,
  Typography,
  Button,
  useTheme,
  useMediaQuery,
  Snackbar,
  Alert,
} from "@mui/material";
import { Menu, ChevronRight } from "@mui/icons-material";
import CVList from "@/components/features/cv-view/CVList";
import CVPreview from "@/components/features/cv-view/CVPreview";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useActiveTaskStore } from "@/store/activeTaskStore";

const DRAWER_WIDTH = 360;

const MyCVsView = () => {
  const [selectedCvId, setSelectedCvId] = useState<string | null>(null);
  const { currentCvId, setCurrentCvId } = useActiveTaskStore();

  useEffect(() => {
    if (currentCvId) {
      setSelectedCvId(currentCvId);
    }
  }, [currentCvId]);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));

  const {
    snackbarOpen,
    snackbarMessage,
    snackbarSeverity,
    showSnackbar,
    handleCloseSnackbar,
  } = useSnackbar();

  const handleDrawerToggle = () => {
    setDrawerOpen(!drawerOpen);
  };

  const handleCvSelect = (cvId: string) => {
    setSelectedCvId(cvId);
    setCurrentCvId(cvId);
    if (isMobile) {
      setDrawerOpen(false);
    }
  };

  const drawerContent = (
    <Box
      sx={{
        width: DRAWER_WIDTH,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.paper",
      }}
    >
      {/* Drawer Header */}
      <Box
        sx={{
          p: 1.5,
          borderBottom: 1,
          borderColor: "divider",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: 64,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          My CVs
        </Typography>
        <IconButton
          onClick={handleDrawerToggle}
          size="small"
          sx={{ display: { xs: "none", md: "inline-flex" } }}
        >
          <ChevronRight />
        </IconButton>
      </Box>

      {/* Create New CV Button */}
      <Box sx={{ p: 2 }}>
        <Button
          variant="contained"
          fullWidth
          size="large"
          sx={{
            py: 1.5,
            borderRadius: 2,
            textTransform: "none",
            fontWeight: 600,
            fontSize: "1rem",
          }}
        >
          Create New CV
        </Button>
      </Box>

      {/* CV List */}
      <Box sx={{ flexGrow: 1, overflow: "hidden" }}>
        <CVList
          onCvSelect={handleCvSelect}
          selectedCvId={selectedCvId}
          showSnackbar={showSnackbar}
        />
      </Box>
    </Box>
  );

  return (
    <>
      <Box sx={{ display: "flex", height: "100%" }}>
        {/* Drawer */}
        <Drawer
          variant={isMobile ? "temporary" : "persistent"}
          anchor="left"
          open={drawerOpen}
          onClose={handleDrawerToggle}
          sx={{
            width: drawerOpen ? DRAWER_WIDTH : 0,
            flexShrink: 0,
            "& .MuiDrawer-paper": {
              width: DRAWER_WIDTH,
              boxSizing: "border-box",
              position: "relative",
              height: "100%",
              border: "none",
              borderRight: 1,
              borderColor: "divider",
            },
          }}
        >
          {drawerContent}
        </Drawer>

        {/* Main Content Area */}
        <Box
          sx={{
            flexGrow: 1,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {/* Top Bar with Menu Button */}
          {!drawerOpen && (
            <Box
              sx={{
                p: 1,
                borderBottom: 1,
                borderColor: "divider",
                bgcolor: "background.paper",
              }}
            >
              <IconButton
                onClick={handleDrawerToggle}
                sx={{
                  p: 1.5,
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 2,
                  "&:hover": {
                    bgcolor: "action.hover",
                  },
                }}
              >
                <Menu />
              </IconButton>
            </Box>
          )}

          {/* CV Preview */}
          <Box
            sx={{
              flexGrow: 1,
              overflow: "auto",
            }}
          >
            <CVPreview cvId={selectedCvId} />
          </Box>
        </Box>
      </Box>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbarSeverity}
          variant="filled"
          sx={{ width: "100%" }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </>
  );
};

export default MyCVsView;
