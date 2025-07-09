"use client";

import React from "react";
import { useRouter, useParams } from "next/navigation";
import { Box, TextField, InputAdornment } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import CVList from "@/components/features/cv-view/CVList";
import { useSnackbar } from "@/hooks/useSnackbar";
import { CvMetadata } from "@/components/features/cv-view/types/cv.types";

const CVListPanel = () => {
  const { showSnackbar } = useSnackbar();
  const [searchQuery, setSearchQuery] = React.useState("");
  const router = useRouter();
  const params = useParams();

  const selectedCvId = typeof params.id === "string" ? params.id : undefined;

  const handleCvSelect = (cv: CvMetadata) => {
    router.push(`/dashboard/my-cvs/${cv.id}`);
  };

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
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
      <Box sx={{ flexGrow: 1, overflow: "hidden" }}>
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
