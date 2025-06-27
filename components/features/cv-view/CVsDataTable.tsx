"use client";

import React, { useState, useEffect } from "react";
import {
  DataGrid,
  GridColDef,
  GridPaginationModel,
  GridSortModel,
} from "@mui/x-data-grid";
import { useApiClient } from "@/hooks/useApiClient";
import { CvMetadata, PaginatedCvList } from "./types/cv.types";
import { Box, Alert } from "@mui/material";

const columns: GridColDef[] = [
  { field: "cv_name", headerName: "CV Name", flex: 1, sortable: true },
  { field: "status", headerName: "Status", width: 150, sortable: true },
  {
    field: "updated_at",
    headerName: "Last Updated",
    width: 180,
    sortable: true,
    valueFormatter: (value: string) => new Date(value).toLocaleString(),
  },
  // We will need to fetch template name separately or adjust the backend DTO
  // For now, we'll omit it from the table to keep the initial implementation simple.
  // { field: 'templateName', headerName: 'Template', width: 180, sortable: false },
];

interface CVsDataTableProps {
  onRowClick: (id: string) => void;
}

const CVsDataTable: React.FC<CVsDataTableProps> = ({ onRowClick }) => {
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

  useEffect(() => {
    const loadCvs = async () => {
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
    };

    loadCvs();
  }, [fetchCvs, paginationModel, sortModel]);

  return (
    <Box sx={{ height: 600, width: "100%" }}>
      {error && <Alert severity="error">{error}</Alert>}
      <DataGrid
        rows={rows}
        columns={columns}
        rowCount={rowCount}
        loading={loading}
        pageSizeOptions={[5, 10, 20]}
        paginationModel={paginationModel}
        onPaginationModelChange={setPaginationModel}
        paginationMode="server"
        sortModel={sortModel}
        onSortModelChange={setSortModel}
        sortingMode="server"
        onRowClick={(params) => onRowClick(params.id as string)}
      />
    </Box>
  );
};

export default CVsDataTable;
