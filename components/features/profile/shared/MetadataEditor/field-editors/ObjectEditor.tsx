import React, { useState, lazy, Suspense } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Select, { SelectChangeEvent } from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import DataObjectIcon from "@mui/icons-material/DataObject";
import { useTheme } from "@mui/material/styles";
import { stylePatterns, responsive, fontWeights } from "@/styles/themeUtils";

import { getNestedValue } from "../utils";

const VisualEditor = lazy(() => import("../VisualEditor"));

interface ObjectEditorProps {
  value: Record<string, unknown>;
  path: (string | number)[];
  parentData: unknown;
  onUpdate: (newRootData: unknown) => void;
}

const ObjectEditor: React.FC<ObjectEditorProps> = ({
  value,
  path,
  parentData,
  onUpdate,
}) => {
  const theme = useTheme();
  const [newKey, setNewKey] = useState("");
  const [newValueType, setNewValueType] = useState<string>("string");
  const [showAddDialog, setShowAddDialog] = useState(false);

  const addProperty = () => {
    if (newKey && !value.hasOwnProperty(newKey)) {
      const newData = JSON.parse(JSON.stringify(parentData));
      // If path is empty, targetObj is newData itself. Otherwise, get the nested object.
      const targetObj =
        path.length > 0 ? getNestedValue(newData, path) : newData;

      if (targetObj && typeof targetObj === "object") {
        let newPropertyValue: unknown;
        switch (newValueType) {
          case "string":
            newPropertyValue = "";
            break;
          case "number":
            newPropertyValue = 0;
            break;
          case "boolean":
            newPropertyValue = false;
            break;
          case "object":
            newPropertyValue = {};
            break;
          case "array":
            newPropertyValue = [];
            break;
          default:
            newPropertyValue = "";
        }
        targetObj[newKey] = newPropertyValue;
        onUpdate(newData);
      }
      setNewKey("");
      setNewValueType("string");
      setShowAddDialog(false);
    }
  };

  const removeProperty = (keyToRemove: string) => {
    const newData = JSON.parse(JSON.stringify(parentData));
    const targetObj = path.length > 0 ? getNestedValue(newData, path) : newData;

    if (targetObj && typeof targetObj === "object") {
      delete targetObj[keyToRemove];
      onUpdate(newData);
    }
  };

  const keys = Object.keys(value);

  return (
    <>
      <Accordion
        defaultExpanded
        sx={{ width: "100%", ...stylePatterns.card(theme) }}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box
            sx={{ display: "flex", alignItems: "center", gap: responsive.gap }}
          >
            <DataObjectIcon color="primary" />
            <Typography
              variant="subtitle1"
              color="primary.main"
              sx={{ fontWeight: fontWeights.medium }}
            >
              Object ({keys.length} keys)
            </Typography>
            <Tooltip title="Add new key-value pair">
              <IconButton
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAddDialog(true);
                }}
                component="div"
                color="success"
                size="small"
                sx={{ ml: responsive.gap }}
              >
                <AddIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </AccordionSummary>
        <AccordionDetails sx={{ p: responsive.padding }}>
          <Stack spacing={responsive.gap}>
            {keys.map((key) => (
              <Paper
                key={key}
                variant="outlined"
                sx={{ p: responsive.padding, ...stylePatterns.card(theme) }}
              >
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    gap: responsive.gap,
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Typography
                      variant="body1"
                      sx={{
                        minWidth: "fit-content",
                        fontWeight: fontWeights.bold,
                        color: "text.primary",
                        mt: 0.5,
                        fontFamily: "monospace",
                      }}
                    >
                      {`"${key}"`}:
                    </Typography>
                    <Tooltip title="Remove key">
                      <IconButton
                        onClick={() => removeProperty(key)}
                        color="error"
                        size="small"
                        sx={{ mt: 0.5 }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                  <Box sx={{ flexGrow: 1 }}>
                    <Suspense
                      fallback={
                        <Typography variant="caption">
                          Loading editor...
                        </Typography>
                      }
                    >
                      <VisualEditor
                        data={value[key]}
                        parentData={parentData}
                        path={[...path, key]}
                        onUpdate={onUpdate}
                      />
                    </Suspense>
                  </Box>
                </Box>
              </Paper>
            ))}
            {keys.length === 0 && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ textAlign: "center", py: 1 }}
              >
                Object is empty. Click {"+"} to add a key-value pair.
              </Typography>
            )}
          </Stack>
        </AccordionDetails>
      </Accordion>

      <Dialog
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Add New Object Property</DialogTitle>
        <DialogContent>
          <Stack spacing={responsive.gap} sx={{ pt: responsive.padding }}>
            <TextField
              label="Key Name"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value.replace(/\s+/g, "_"))}
              fullWidth
              size="small"
              variant="outlined"
              helperText="Spaces will be replaced with underscores."
            />
            <FormControl fullWidth size="small">
              <InputLabel id="new-value-type-label">Value Type</InputLabel>
              <Select
                labelId="new-value-type-label"
                value={newValueType}
                onChange={(e: SelectChangeEvent<string>) =>
                  setNewValueType(e.target.value)
                }
                label="Value Type"
              >
                <MenuItem value="string">String</MenuItem>
                <MenuItem value="number">Number</MenuItem>
                <MenuItem value="boolean">Boolean</MenuItem>
                <MenuItem value="object">Object</MenuItem>
                <MenuItem value="array">Array</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: responsive.padding }}>
          <Button onClick={() => setShowAddDialog(false)}>Cancel</Button>
          <Button
            onClick={addProperty}
            variant="contained"
            color="primary"
            disabled={!newKey || value.hasOwnProperty(newKey)}
          >
            Add
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ObjectEditor;
