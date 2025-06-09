import React, { useState, useEffect, Suspense } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Tooltip from "@mui/material/Tooltip";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";

// MUI Icons
import ViewModuleIcon from "@mui/icons-material/ViewModule";
import CodeIcon from "@mui/icons-material/Code";
import VisibilityIcon from "@mui/icons-material/Visibility";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import FactCheckIcon from "@mui/icons-material/FactCheck";

// The user's preferred JSON editor
import { JsonEditor, githubDarkTheme } from "json-edit-react";

// Sub-components of MetadataEditor
const VisualEditor = React.lazy(() => import("./VisualEditor"));
const TableView = React.lazy(() => import("./TableView"));

export interface MetadataEditorProps {
  initialData: Record<string, unknown>;
  onDataChange: (newData: Record<string, unknown>) => void;
}

const MetadataEditor: React.FC<MetadataEditorProps> = ({
  initialData,
  onDataChange,
}) => {
  const [data, setData] = useState<Record<string, unknown>>(initialData);
  const [viewMode, setViewMode] = useState<number>(0); // 0: visual, 1: json, 2: table

  // State for the JSON editor text (controlled by json-edit-react, but we might need to sync if user switches tabs)
  // json-edit-react typically manages its own internal text state.
  // We need to ensure that when data changes (e.g., via VisualEditor), the JsonEditor component receives the new data.
  // And when JsonEditor changes data, the root `data` state is updated.

  const [jsonError, setJsonError] = useState<string>("");

  // Sync internal state if initialData prop changes from parent
  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setViewMode(newValue);
    setJsonError("");
  };

  const handleVisualOrTableUpdate = (newDataFromChild: unknown) => {
    if (
      typeof newDataFromChild === "object" &&
      newDataFromChild !== null &&
      !Array.isArray(newDataFromChild)
    ) {
      const newObjectData = newDataFromChild as Record<string, unknown>;
      setData(newObjectData);
      onDataChange(newObjectData);
    } else {
      // Handle cases where newDataFromChild is not a valid Record<string, unknown>
      // This might involve logging an error or setting a default state
      console.error(
        "Invalid data structure received in handleVisualOrTableUpdate:",
        newDataFromChild
      );
      // Optionally, reset to a safe state or show an error to the user
      // For now, we'll just log it.
    }
  };

  const handleJsonEditorUpdate = (updateProps: {
    newData: unknown;
    currentData: unknown;
    newValue: unknown;
    currentValue: unknown;
    name: string | number;
    path: (string | number)[];
  }) => {
    if (
      typeof updateProps.newData === "object" &&
      updateProps.newData !== null &&
      !Array.isArray(updateProps.newData)
    ) {
      const newObjectData = updateProps.newData as Record<string, unknown>;
      setData(newObjectData);
      onDataChange(newObjectData);
      setJsonError("");
    } else if (
      updateProps.newData === null ||
      typeof updateProps.newData !== "object"
    ) {
      setJsonError("Invalid metadata structure: root must be an object.");
    } else {
      setJsonError("Metadata root must be an object.");
    }
  };

  return (
    <Box sx={{ mb: 4 }}>
      <Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 3 }}>
          <FactCheckIcon color="primary" />
          <Typography
            variant="h6"
            sx={{ color: "primary.main", fontWeight: 600 }}
          >
            Facts
          </Typography>
          <Tooltip title="Add custom details, skills used, or structured data (e.g., { 'technology': 'React', 'team_size': 5 }). Use the editors below to manage these facts.">
            <InfoOutlinedIcon fontSize="small" color="action" />
          </Tooltip>
        </Box>
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 2 }}>
        <Tabs value={viewMode} onChange={handleTabChange} variant="fullWidth">
          <Tab
            icon={<ViewModuleIcon />}
            label="Visual Editor"
            iconPosition="start"
            id="metadata-visual-tab"
            aria-controls="metadata-visual-panel"
          />
          <Tab
            icon={<CodeIcon />}
            label="JSON Editor"
            iconPosition="start"
            id="metadata-json-tab"
            aria-controls="metadata-json-panel"
          />
          <Tab
            icon={<VisibilityIcon />}
            label="Table View"
            iconPosition="start"
            id="metadata-table-tab"
            aria-controls="metadata-table-panel"
          />
        </Tabs>
      </Box>

      <Suspense
        fallback={
          <Box sx={{ display: "flex", justifyContent: "center", p: 3 }}>
            <CircularProgress />
          </Box>
        }
      >
        {viewMode === 0 && (
          <Box
            role="tabpanel"
            hidden={viewMode !== 0}
            id="metadata-visual-panel"
            aria-labelledby="metadata-visual-tab"
          >
            <VisualEditor
              data={data}
              path={[]}
              parentData={data}
              onUpdate={handleVisualOrTableUpdate}
            />
          </Box>
        )}

        {viewMode === 1 && (
          <Box
            role="tabpanel"
            hidden={viewMode !== 1}
            id="metadata-json-panel"
            aria-labelledby="metadata-json-tab"
          >
            {jsonError && (
              <Alert severity="error" variant="outlined" sx={{ mb: 1.5 }}>
                {jsonError}
              </Alert>
            )}
            <JsonEditor
              data={data}
              onUpdate={handleJsonEditorUpdate}
              theme={githubDarkTheme}
              maxWidth="100%"
              enableClipboard={true}
              showCollectionCount={true}
            />
          </Box>
        )}

        {viewMode === 2 && (
          <Box
            role="tabpanel"
            hidden={viewMode !== 2}
            id="metadata-table-panel"
            aria-labelledby="metadata-table-tab"
          >
            <TableView data={data} />
          </Box>
        )}
      </Suspense>
    </Box>
  );
};

export default MetadataEditor;
