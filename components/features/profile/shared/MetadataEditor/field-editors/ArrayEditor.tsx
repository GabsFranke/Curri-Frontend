import React, { useState, lazy, Suspense } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Chip from "@mui/material/Chip";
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
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Select, { SelectChangeEvent } from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import DataArrayIcon from "@mui/icons-material/DataArray";
import { useTheme } from "@mui/material/styles";
import { stylePatterns, responsive, fontWeights } from "@/styles/themeUtils";

import { getNestedValue, setNestedValue } from "../utils";

const VisualEditor = lazy(() => {
  return import("../VisualEditor");
});

interface ArrayEditorProps {
  value: unknown[];
  path: (string | number)[];
  parentData: unknown; // The root data object
  onUpdate: (newRootData: unknown) => void;
}

const ArrayEditor: React.FC<ArrayEditorProps> = ({
  value,
  path,
  parentData,
  onUpdate,
}) => {
  const theme = useTheme(); // Added theme hook
  const [newItemType, setNewItemType] = useState<string>("string");
  const [showAddDialog, setShowAddDialog] = useState(false);

  const addItem = () => {
    const newData = JSON.parse(JSON.stringify(parentData));
    const arrayFromPath = getNestedValue(newData, path);
    const currentArray = Array.isArray(arrayFromPath) ? arrayFromPath : [];
    let newItem: unknown;

    switch (newItemType) {
      case "string":
        newItem = "";
        break;
      case "number":
        newItem = 0;
        break;
      case "boolean":
        newItem = false;
        break;
      case "object":
        newItem = {};
        break;
      case "array":
        newItem = [];
        break;
      default:
        newItem = "";
    }

    const newArray = [...currentArray, newItem];
    setNestedValue(newData, path, newArray);
    onUpdate(newData);
    setShowAddDialog(false);
  };

  const removeItem = (index: number) => {
    const newData = JSON.parse(JSON.stringify(parentData));
    const arrayFromPath = getNestedValue(newData, path);
    const currentArray = Array.isArray(arrayFromPath) ? arrayFromPath : [];
    const newArray = currentArray.filter(
      (_: unknown, i: number) => i !== index
    );
    setNestedValue(newData, path, newArray);
    onUpdate(newData);
  };

  return (
    <>
      <Accordion
        defaultExpanded
        sx={{ width: "100%", ...stylePatterns.card(theme) }}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: responsive.gap,
            }}
          >
            <DataArrayIcon color="secondary" />
            <Typography
              variant="subtitle1"
              color="secondary.main"
              sx={{ fontWeight: fontWeights.medium }}
            >
              Array ({value.length} items)
            </Typography>
            <Tooltip title="Add new item">
              <IconButton
                onClick={(e) => {
                  e.stopPropagation(); // Prevent accordion toggle
                  setShowAddDialog(true);
                }}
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
            {value.map((item, index) => (
              <Paper
                key={index}
                variant="outlined"
                sx={{ p: responsive.padding, ...stylePatterns.card(theme) }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: responsive.gap,
                  }}
                >
                  <Chip
                    label={`[${index}]`}
                    size="small"
                    variant="outlined"
                    color="secondary"
                    sx={{ mt: 0.5 }}
                  />
                  <Box sx={{ flexGrow: 1 }}>
                    <Suspense
                      fallback={
                        <Typography variant="caption">
                          Loading editor...
                        </Typography>
                      }
                    >
                      <VisualEditor
                        data={item}
                        parentData={parentData}
                        path={[...path, index]}
                        onUpdate={(newRootDataFromItemEditor: unknown) => {
                          onUpdate(newRootDataFromItemEditor);
                        }}
                      />
                    </Suspense>
                  </Box>
                  <Tooltip title="Remove item">
                    <IconButton
                      onClick={() => removeItem(index)}
                      color="error"
                      size="small"
                      sx={{ mt: 0.5 }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Paper>
            ))}
            {value.length === 0 && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ textAlign: "center", py: 1 }}
              >
                Array is empty. Click {"+"} to add an item.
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
        <DialogTitle>Add New Array Item</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: responsive.padding }}>
            <InputLabel id="new-item-type-label">Item Type</InputLabel>
            <Select
              labelId="new-item-type-label"
              value={newItemType}
              onChange={(e: SelectChangeEvent<string>) =>
                setNewItemType(e.target.value)
              }
              label="Item Type"
            >
              <MenuItem value="string">String</MenuItem>
              <MenuItem value="number">Number</MenuItem>
              <MenuItem value="boolean">Boolean</MenuItem>
              <MenuItem value="object">Object</MenuItem>
              <MenuItem value="array">Array</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ p: responsive.padding }}>
          <Button onClick={() => setShowAddDialog(false)}>Cancel</Button>
          <Button onClick={addItem} variant="contained" color="primary">
            Add
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ArrayEditor;
