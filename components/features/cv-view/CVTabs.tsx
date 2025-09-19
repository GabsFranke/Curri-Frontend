import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import {
  Box,
  Tabs,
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

const CVTabs: React.FC = () => {
  const { openCvIds, closeCvTab, clearAllTabs, setFocusedCvId } =
    useCvViewStore();
  const { activeDocument, setActiveDocument, clearActiveDocument } =
    useActiveDocumentStore();
  const focusedCvId = activeDocument?.type === "cv" ? activeDocument.id : null;
  const theme = useTheme();
  const router = useRouter();
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);

  const handleChange = (_event: React.SyntheticEvent, newValue: string) => {
    setActiveDocument(newValue, "cv");
    setFocusedCvId(newValue);
  };

  const handleClearAllClick = () => {
    setConfirmDialogOpen(true);
  };

  const handleClearAllConfirm = () => {
    clearAllTabs();
    clearActiveDocument();
    router.push("/dashboard/my-cvs");
    setConfirmDialogOpen(false);
  };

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
          value={openCvIds.includes(focusedCvId || "") ? focusedCvId : false}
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
          {openCvIds.map((cvId) => (
            <CVTab key={cvId} cvId={cvId} value={cvId} onClose={closeCvTab} />
          ))}
        </Tabs>

        {openCvIds.length > 1 && (
          <Tooltip title="Close All Tabs">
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
            Are you sure you want to close all open CV tabs?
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
