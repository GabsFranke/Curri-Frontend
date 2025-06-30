"use client";

import React from "react";
import {
  Box,
  Typography,
  Button,
  TextField,
  InputAdornment,
  Modal,
  Fade,
  Backdrop,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import CVList from "@/components/features/cv-view/CVList";
import CVPreview from "@/components/features/cv-view/CVPreview";
import { useSnackbar } from "@/hooks/useSnackbar";
import { usePanelStore } from "@/store/panelStore";

const CVListPanel = () => {
  const { showSnackbar } = useSnackbar();
  const { setActivePanel } = usePanelStore();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [selectedCvId, setSelectedCvId] = React.useState<string | null>(null);

  const handleCvSelect = (cvId: string) => {
    setSelectedCvId(cvId);
    setPreviewOpen(true);
  };

  const handlePreviewClose = () => {
    setPreviewOpen(false);
    setSelectedCvId(null);
  };

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Box sx={{ p: 2, borderBottom: 1, borderColor: "divider" }}>
        <Typography variant="h6" gutterBottom>
          My CVs
        </Typography>
        <TextField
          fullWidth
          variant="outlined"
          size="small"
          placeholder="Search CVs..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          }}
          sx={{ mb: 2 }}
        />
        <Button
          variant="contained"
          fullWidth
          onClick={() => setActivePanel("cv-generator")}
        >
          Go to CV Generator
        </Button>
      </Box>
      <Box sx={{ flexGrow: 1, overflow: "hidden" }}>
        <CVList
          onCvSelect={handleCvSelect}
          showSnackbar={showSnackbar}
          searchQuery={searchQuery}
        />
      </Box>
      <Modal
        open={previewOpen}
        onClose={handlePreviewClose}
        closeAfterTransition
        slots={{ backdrop: Backdrop }}
        slotProps={{
          backdrop: {
            timeout: 500,
          },
        }}
      >
        <Fade in={previewOpen}>
          <Box
            sx={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: { xs: "90vw", md: "60vw" },
              height: { xs: "80vh", md: "90vh" },
              bgcolor: "background.paper",
              border: "2px solid #000",
              boxShadow: 24,
              p: 4,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Typography variant="h6" component="h2" gutterBottom>
              CV Preview
            </Typography>
            <Box sx={{ flexGrow: 1, overflow: "auto" }}>
              <CVPreview cvId={selectedCvId} />
            </Box>
          </Box>
        </Fade>
      </Modal>
    </Box>
  );
};

export default CVListPanel;
