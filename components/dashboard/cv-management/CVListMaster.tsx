"use client";

import React, { useState, useEffect } from "react";
import useSWR from "swr";
import {
  Box,
  Alert,
  useTheme,
  Snackbar,
  Skeleton,
  Card,
  CardContent,
  Button,
} from "@mui/material";
import { keyframes } from "@mui/system";
import { CvMetadata } from "../cv-view/types/cv.types";
import { fetcherCvs } from "@/lib/swrFetchers";
import { stylePatterns } from "@/styles/themeUtils";
import { useCVManagementStore } from "@/store/cvManagementStore";
import { useCvViewStore } from "@/store/cvViewStore";
import { patchCvMetadata } from "@/lib/apiClient";
import CVListFilters from "./CVListFilters";
import CVListSort from "./CVListSort";
import CVListEmpty from "./CVListEmpty";
import CVCard from "./CVCard";
import { useCVTags } from "./hooks/useCVTags";
import { useCVFiltering } from "./hooks/useCVFiltering";

const fadeIn = keyframes`
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
`;

const slideIn = keyframes`
  from {
    opacity: 0;
    transform: translateX(-20px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
`;

interface CVListMasterProps {
  selectedCvId: string | null;
  onCvSelect: (cvId: string | null) => void;
}

/**
 * CVListMaster Component
 *
 * Master panel in the CV management view that displays a filterable,
 * sortable list of CVs with search and quick actions.
 *
 * Features:
 * - Search and filter CVs by name, tags, status, favorites
 * - Sort CVs by various criteria
 * - Display CV cards with thumbnails and metadata
 * - Quick actions (preview, download, favorite toggle)
 * - Optimistic updates for favorite toggle
 */
const CVListMaster: React.FC<CVListMasterProps> = ({
  selectedCvId,
  onCvSelect,
}) => {
  const theme = useTheme();
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarSeverity, setSnackbarSeverity] = useState<"success" | "error">(
    "success"
  );

  const showSnackbar = (
    message: string,
    severity: "success" | "error" = "success"
  ) => {
    setSnackbarMessage(message);
    setSnackbarSeverity(severity);
    setSnackbarOpen(true);
  };

  // Get filter and sort state from store
  const {
    filters,
    sortBy,
    sortOrder,
    setSearchQuery,
    setTagFilter,
    setFavoriteFilter,
    setStatusFilter,
    setSorting,
    updateContextFromCv,
    clearActiveChatContext,
  } = useCVManagementStore();

  // Get open CV IDs to show which CVs have open tabs
  const { openCvIds } = useCvViewStore();

  // Local state for debounced search
  const [searchInput, setSearchInput] = useState(filters.searchQuery);

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, setSearchQuery]);

  // Fetch CV list with SWR for caching and revalidation
  const {
    data: cvs,
    error,
    isLoading,
    mutate,
  } = useSWR<CvMetadata[]>("/api/v1/cvs?page=1&limit=100", fetcherCvs, {
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
  });

  // Extract unique tags from all CVs
  const { availableTags } = useCVTags(cvs);

  // Filter and sort CVs
  const { filteredAndSortedCvs } = useCVFiltering({
    cvs,
    filters,
    sortBy,
    sortOrder,
  });

  // Handle favorite toggle with optimistic updates
  const handleFavoriteToggle = async (cvId: string, currentValue: boolean) => {
    const newValue = !currentValue;

    // Optimistically update the UI
    mutate(
      (currentData) => {
        if (!currentData) return currentData;
        return currentData.map((cv) =>
          cv.id === cvId ? { ...cv, is_favorite: newValue } : cv
        );
      },
      false // Don't revalidate immediately
    );

    try {
      // Call API to update favorite status
      await patchCvMetadata(cvId, { is_favorite: newValue });

      // Revalidate to ensure consistency
      mutate();

      showSnackbar(
        newValue ? "Added to favorites" : "Removed from favorites",
        "success"
      );
    } catch (error) {
      // Revert on error
      mutate();
      showSnackbar("Failed to update favorite status", "error");
      console.error("Error toggling favorite:", error);
    }
  };

  // Check if any filters are active
  const hasActiveFilters =
    filters.searchQuery || filters.tags.length > 0 || filters.status.length > 0;

  // Loading state with skeletons
  if (isLoading && (!cvs || cvs.length === 0)) {
    return (
      <Box
        sx={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          borderRight: `1px solid ${theme.palette.divider}`,
          ...stylePatterns.contentArea(theme),
        }}
      >
        {/* Skeleton for filters */}
        <Box sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
          <Skeleton variant="rectangular" height={40} sx={{ mb: 2 }} />
          <Box sx={{ display: "flex", gap: 1 }}>
            <Skeleton variant="rectangular" height={40} sx={{ flex: 1 }} />
            <Skeleton variant="rectangular" height={40} width={150} />
            <Skeleton variant="rectangular" height={40} width={40} />
          </Box>
        </Box>

        {/* Skeleton for sort */}
        <Box
          sx={{
            px: 2,
            py: 1,
            borderBottom: `1px solid ${theme.palette.divider}`,
            display: "flex",
            gap: 1,
          }}
        >
          <Skeleton variant="rectangular" height={40} sx={{ flex: 1 }} />
          <Skeleton variant="rectangular" height={40} width={40} />
        </Box>

        {/* Skeleton for CV cards */}
        <Box sx={{ flex: 1, overflow: "auto", p: 2 }}>
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} sx={{ mb: 1.5 }}>
              <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
                <Box sx={{ display: "flex", gap: 1.5 }}>
                  <Skeleton variant="rectangular" width={60} height={80} />
                  <Box sx={{ flex: 1 }}>
                    <Skeleton variant="text" width="70%" height={24} />
                    <Skeleton variant="text" width="40%" height={20} />
                    <Box sx={{ display: "flex", gap: 0.5, mt: 1 }}>
                      <Skeleton variant="rectangular" width={60} height={18} />
                      <Skeleton variant="rectangular" width={60} height={18} />
                    </Box>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      </Box>
    );
  }

  // Error state with retry
  if (error) {
    return (
      <Box
        sx={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          borderRight: `1px solid ${theme.palette.divider}`,
          ...stylePatterns.contentArea(theme),
        }}
      >
        <Box sx={{ p: 3 }}>
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => mutate()}
                sx={{ fontWeight: 600 }}
              >
                Retry
              </Button>
            }
            sx={{ mb: 2 }}
          >
            {error.message || "Failed to load CVs. Please try again."}
          </Alert>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        borderRight: `1px solid ${theme.palette.divider}`,
        ...stylePatterns.contentArea(theme),
      }}
    >
      {/* Search and Filter UI */}
      <CVListFilters
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        onClearSearch={() => {
          setSearchInput("");
          setSearchQuery("");
        }}
        selectedTags={filters.tags}
        onTagsChange={setTagFilter}
        availableTags={availableTags}
        selectedStatuses={filters.status}
        onStatusChange={setStatusFilter}
        showFavoritesOnly={filters.favorites}
        onFavoritesToggle={() => setFavoriteFilter(!filters.favorites)}
      />

      {/* Sort Controls */}
      <CVListSort
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSortChange={(newSortBy) => setSorting(newSortBy, sortOrder)}
        onSortOrderToggle={() =>
          setSorting(sortBy, sortOrder === "asc" ? "desc" : "asc")
        }
      />

      {/* CV List */}
      <Box
        sx={{
          flex: 1,
          overflow: "auto",
          p: 2,
        }}
      >
        {filteredAndSortedCvs.length > 0 ? (
          <Box
            sx={{
              animation: `${fadeIn} 0.4s ease-in-out`,
            }}
          >
            {filteredAndSortedCvs.map((cv, index) => (
              <Box
                key={cv.id}
                sx={{
                  animation: `${slideIn} 0.3s ease-in-out ${
                    index * 0.05
                  }s both`,
                }}
              >
                <CVCard
                  cv={cv}
                  isSelected={selectedCvId === cv.id}
                  isOpen={openCvIds.includes(cv.id)}
                  onSelect={(cvId) => {
                    // Select the CV in the store for Applications tab sync
                    onCvSelect(cvId);
                    
                    // Update or clear active chat context based on selection
                    if (cvId) {
                      updateContextFromCv(cv);
                    } else {
                      clearActiveChatContext();
                    }
                  }}
                  onFavoriteToggle={handleFavoriteToggle}
                  onCvUpdated={mutate}
                />
              </Box>
            ))}
          </Box>
        ) : (
          <CVListEmpty hasActiveFilters={!!hasActiveFilters} />
        )}
      </Box>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity={snackbarSeverity}
          sx={{ width: "100%" }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default CVListMaster;
