"use client";

import React, { useState } from "react";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CVsDataTable from "@/components/features/cv-view/CVsDataTable";
import CVPreview from "@/components/features/cv-view/CVPreview";
import { Resizable } from "re-resizable";
import { Snackbar, Alert, IconButton } from "@mui/material";
import { KeyboardArrowUp, KeyboardArrowDown } from "@mui/icons-material";
import { useSnackbar } from "@/hooks/useSnackbar";

const MyCVsView = () => {
  const [selectedCvId, setSelectedCvId] = useState<string | null>(null);
  const [isTableCollapsed, setIsTableCollapsed] = useState(false);
  const [tableHeight, setTableHeight] = useState("40%");
  const {
    snackbarOpen,
    snackbarMessage,
    snackbarSeverity,
    showSnackbar,
    handleCloseSnackbar,
  } = useSnackbar();

  return (
    <>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          height: "calc(100vh - 112px)", // Adjust height for parent padding
          overflow: "hidden",
        }}
      >
        <Resizable
          size={{
            width: "100%",
            height: isTableCollapsed ? 56 : tableHeight,
          }}
          minHeight={isTableCollapsed ? 56 : "20%"}
          maxHeight="80%"
          onResizeStop={(e, direction, ref, d) => {
            setTableHeight(tableHeight + d.height);
          }}
          enable={{
            top: false,
            right: false,
            bottom: !isTableCollapsed,
            left: false,
          }}
          style={{
            transition: "height 0.3s ease-in-out",
          }}
        >
          <Paper
            elevation={0}
            sx={{
              p: 2,
              height: "100%",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mb: 1,
                flexShrink: 0,
              }}
            >
              <Typography variant="h5" component="h2">
                My Generated CVs
              </Typography>
              <Box>
                <Button variant="contained" sx={{ mr: 1 }}>
                  Create New CV
                </Button>
                <IconButton
                  onClick={() => setIsTableCollapsed(!isTableCollapsed)}
                >
                  {isTableCollapsed ? (
                    <KeyboardArrowDown />
                  ) : (
                    <KeyboardArrowUp />
                  )}
                </IconButton>
              </Box>
            </Box>
            {!isTableCollapsed && (
              <Box sx={{ flexGrow: 1, overflow: "auto" }}>
                <CVsDataTable
                  onRowClick={setSelectedCvId}
                  showSnackbar={showSnackbar}
                />
              </Box>
            )}
          </Paper>
        </Resizable>
        <Box sx={{ flexGrow: 1, p: 2, overflow: "auto" }}>
          <CVPreview cvId={selectedCvId} />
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
