"use client";

import React from "react";
import { useParams, useRouter } from "next/navigation";
import { Box, TextField, InputAdornment, useTheme } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import CVList from "@/components/features/cv-view/CVList";
import { useSnackbar } from "@/hooks/useSnackbar";
import { CvMetadata } from "@/components/features/cv-view/types/cv.types";
import { useCvViewStore } from "@/store/cvViewStore";

const CVListPanel = () => {
  const { showSnackbar } = useSnackbar();
  const [searchQuery, setSearchQuery] = React.useState("");
  const params = useParams();
  const router = useRouter();
  const { openCvTab, setFocusedCvId } = useCvViewStore();
  const theme = useTheme();
  const selectedCvId = typeof params.id === "string" ? params.id : undefined;

  const handleCvSelect = (cv: CvMetadata) => {
    openCvTab(cv.id);
    setFocusedCvId(cv.id);
    router.push(`/dashboard/my-cvs`);
  };

  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 1,
      }}
    >
      <Box sx={{ p: 2 }}>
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
        />
      </Box>
      <Box
        sx={{
          flexGrow: 1,
          overflow: "hidden",
          backgroundColor: theme.palette.background.alternate,
        }}
      >
        <CVList
          onCvSelect={handleCvSelect}
          selectedCvId={selectedCvId}
          showSnackbar={showSnackbar}
          searchQuery={searchQuery}
        />
      </Box>
    </Box>
  );
};

export default CVListPanel;
