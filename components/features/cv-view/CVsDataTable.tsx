"use client";

import React, { useState, useEffect } from "react";
import {
  DataGrid,
  GridColDef,
  GridPaginationModel,
  GridSortModel,
} from "@mui/x-data-grid";
import { useApiClient } from "@/hooks/useApiClient";
import { CvMetadata, PaginatedCvList, CvStatus } from "./types/cv.types";
import {
  Box,
  Alert,
  IconButton,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Button,
  useTheme,
} from "@mui/material";
import { stylePatterns } from "@/styles/themeUtils";
import {
  Download,
  Favorite,
  Delete,
  Archive,
  FileCopy,
  Edit,
} from "@mui/icons-material";

const ActionCell = ({
  row,
  loadCvs,
  showSnackbar,
}: {
  row: CvMetadata;
  loadCvs: () => void;
  showSnackbar: (message: string, severity?: AlertColor) => void;
}) => {
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const {
    updateCvMetadata,
    deleteCv,
    archiveCv,
    duplicateCv,
    getCvDownloadUrl,
  } = useApiClient();
  const status = row.status as CvStatus;

  const performAction = async (
    action: string,
    apiCall: () => Promise<unknown>
  ) => {
    setLoadingAction(action);
    try {
      await apiCall();
      showSnackbar(`CV successfully ${action}ed.`, "success");
      loadCvs();
    } catch (error) {
      console.error(`Failed to ${action} CV`, error);
      showSnackbar(`Failed to ${action} CV.`, "error");
    } finally {
      setLoadingAction(null);
    }
  };

  const handleFavorite = () =>
    performAction("favorite", () =>
      updateCvMetadata(row.id, { is_favorite: !row.is_favorite })
    );

  const handleDownload = () =>
    performAction("download", async () => {
      const result = await getCvDownloadUrl(row.id);
      window.open(result.data.downloadUrl, "_blank");
    });

  const handleDelete = () => {
    performAction("delete", () => deleteCv(row.id));
    setOpenDeleteDialog(false);
  };

  const handleArchive = () => performAction("archive", () => archiveCv(row.id));

  const handleDuplicate = () =>
    performAction("duplicate", () => duplicateCv(row.id));

  const handleEdit = () => {
    logger.debug("Edit", row.id);
  };

  return (
    <>
      <Box>
        <IconButton onClick={handleFavorite} disabled={!!loadingAction}>
          {loadingAction === "favorite" ? (
            <CircularProgress size={24} />
          ) : (
            <Favorite color={row.is_favorite ? "error" : "action"} />
          )}
        </IconButton>
        {(status === "DRAFT" || status === "PREVIEW_READY") && (
          <IconButton onClick={handleEdit} disabled={!!loadingAction}>
            {loadingAction === "edit" ? (
              <CircularProgress size={24} />
            ) : (
              <Edit />
            )}
          </IconButton>
        )}
        {status === "FINALIZED" && (
          <IconButton onClick={handleDownload} disabled={!!loadingAction}>
            {loadingAction === "download" ? (
              <CircularProgress size={24} />
            ) : (
              <Download />
            )}
          </IconButton>
        )}
        {status === "FINALIZED" && (
          <IconButton onClick={handleDuplicate} disabled={!!loadingAction}>
            {loadingAction === "duplicate" ? (
              <CircularProgress size={24} />
            ) : (
              <FileCopy />
            )}
          </IconButton>
        )}
        {(status === "DRAFT" ||
          status === "PREVIEW_READY" ||
          status === "FINALIZED" ||
          status === "ERROR") && (
          <IconButton onClick={handleArchive} disabled={!!loadingAction}>
            {loadingAction === "archive" ? (
              <CircularProgress size={24} />
            ) : (
              <Archive />
            )}
          </IconButton>
        )}
        <IconButton
          onClick={() => setOpenDeleteDialog(true)}
          disabled={!!loadingAction}
        >
          {loadingAction === "delete" ? (
            <CircularProgress size={24} />
          ) : (
            <Delete />
          )}
        </IconButton>
      </Box>
      <Dialog
        open={openDeleteDialog}
        onClose={() => setOpenDeleteDialog(false)}
      >
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete the CV named {`"`}
            {row.cv_name}
            {`"`}? This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDeleteDialog(false)}>Cancel</Button>
          <Button onClick={handleDelete} color="error">
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

import { AlertColor } from "@mui/material/Alert";
import logger from "@/lib/logger";
import { getColorWithOpacity } from "@/styles/themeUtils";

interface CVsDataTableProps {
  onRowClick: (id: string) => void;
  showSnackbar: (message: string, severity?: AlertColor) => void;
  selectedCvId?: string | null;
  compact?: boolean;
}

const CVsDataTable: React.FC<CVsDataTableProps> = ({
  onRowClick,
  showSnackbar,
  selectedCvId,
  compact = false,
}) => {
  const { fetchCvs } = useApiClient();
  const [rows, setRows] = useState<CvMetadata[]>([]);
  const [rowCount, setRowCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 10,
  });

  const [sortModel, setSortModel] = useState<GridSortModel>([]);

  const loadCvs = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page: paginationModel.page + 1, // API is 1-based
        limit: paginationModel.pageSize,
        sortBy: sortModel.length > 0 ? sortModel[0].field : undefined,
        sortOrder: sortModel.length > 0 ? sortModel[0].sort : undefined,
      };
      const response = await fetchCvs(params);
      const paginatedList = response.data as PaginatedCvList;
      setRows(paginatedList.data);
      setRowCount(paginatedList.total);
    } catch (err) {
      setError("Failed to fetch CVs. Please try again later.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [fetchCvs, paginationModel, sortModel]);

  useEffect(() => {
    loadCvs();
  }, [loadCvs]);

  const columns: GridColDef[] = compact
    ? [
        { field: "cv_name", headerName: "CV Name", flex: 1, sortable: true },
        { field: "status", headerName: "Status", width: 100, sortable: true },
        {
          field: "updated_at",
          headerName: "Last Updated",
          width: 120,
          sortable: true,
          valueFormatter: (value: string) =>
            new Date(value).toLocaleDateString(),
        },
      ]
    : [
        { field: "cv_name", headerName: "CV Name", flex: 1, sortable: true },
        { field: "status", headerName: "Status", width: 150, sortable: true },
        {
          field: "updated_at",
          headerName: "Last Updated",
          width: 180,
          sortable: true,
          valueFormatter: (value: string) => new Date(value).toLocaleString(),
        },
        {
          field: "actions",
          headerName: "Actions",
          width: 200,
          sortable: false,
          renderCell: (params) => (
            <ActionCell
              row={params.row}
              loadCvs={loadCvs}
              showSnackbar={showSnackbar}
            />
          ),
        },
      ];

  const theme = useTheme();

  return (
    <Box sx={{ height: compact ? "100%" : 600, width: "100%" }}>
      {error && <Alert severity="error">{error}</Alert>}
      <DataGrid
        rows={rows}
        columns={columns}
        rowCount={rowCount}
        loading={loading}
        pageSizeOptions={compact ? [10, 20] : [5, 10, 20]}
        paginationModel={paginationModel}
        onPaginationModelChange={setPaginationModel}
        paginationMode="server"
        sortModel={sortModel}
        onSortModelChange={setSortModel}
        sortingMode="server"
        onRowClick={(params) => onRowClick(params.id as string)}
        sx={{
          border: 0,
          "& .MuiDataGrid-main": {
            borderRadius: theme.shape.borderRadius,
          },
          "& .MuiDataGrid-cell": {
            borderBottom: compact
              ? "none"
              : `1px solid ${theme.palette.divider}`,
            fontSize: compact ? "0.875rem" : "1rem",
            py: compact ? 0.5 : 1,
          },
          "& .MuiDataGrid-columnHeaders": {
            backgroundColor: theme.palette.background.default,
            borderBottom: `2px solid ${theme.palette.divider}`,
            fontSize: compact ? "0.75rem" : "0.875rem",
            fontWeight: 600,
            "& .MuiDataGrid-columnHeader": {
              py: compact ? 1 : 1.5,
            },
          },
          "& .MuiDataGrid-row": {
            cursor: "pointer",
            "&:hover": {
              backgroundColor: theme.palette.action.hover,
            },
            "&.Mui-selected": {
              backgroundColor: selectedCvId
                ? getColorWithOpacity(theme, "primary.main", 0.15)
                : "transparent",
              "&:hover": {
                backgroundColor: selectedCvId
                  ? getColorWithOpacity(theme, "primary.main", 0.25)
                  : theme.palette.action.hover,
              },
            },
          },
          [`& .MuiDataGrid-row[data-id="${selectedCvId}"]`]: {
            backgroundColor: getColorWithOpacity(theme, "primary.main", 0.15),
            "&:hover": {
              backgroundColor: getColorWithOpacity(theme, "primary.main", 0.25),
            },
          },
          "& .MuiDataGrid-footerContainer": {
            borderTop: compact ? "none" : `1px solid ${theme.palette.divider}`,
            minHeight: compact ? 40 : 52,
          },
        }}
      />
    </Box>
  );
};

export default CVsDataTable;
