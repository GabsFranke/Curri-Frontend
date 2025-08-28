import React, { useState } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import EditIcon from "@mui/icons-material/Edit";
import { useTheme } from "@mui/material/styles";
import { stylePatterns, responsive, fontWeights } from "@/styles/themeUtils";
import { setNestedValue } from "../utils";

interface NumberEditorProps {
  value: number;
  path: (string | number)[];
  parentData: unknown;
  onUpdate: (newRootData: unknown) => void;
}

const NumberEditor: React.FC<NumberEditorProps> = ({
  value,
  path,
  parentData,
  onUpdate,
}) => {
  const theme = useTheme();
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value.toString());

  const handleSave = () => {
    const numValue = parseFloat(editValue);
    if (!isNaN(numValue)) {
      const newData = JSON.parse(JSON.stringify(parentData));
      setNestedValue(newData, path, numValue);
      onUpdate(newData);
    }
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditValue(value.toString());
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: responsive.gap,
          width: "100%",
        }}
      >
        <TextField
          type="number"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          size="small"
          fullWidth
          variant="outlined"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault(); // Prevent form submission if nested
              handleSave();
            }
            if (e.key === "Escape") handleCancel();
          }}
          autoFocus
        />
        <Tooltip title="Save">
          <IconButton onClick={handleSave} color="success" size="small">
            <SaveIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Cancel">
          <IconButton onClick={handleCancel} color="error" size="small">
            <CancelIcon />
          </IconButton>
        </Tooltip>
      </Box>
    );
  }

  return (
    <Card
      variant="outlined"
      sx={{
        ...stylePatterns.card(theme),
        cursor: "pointer",
        "&:hover": { bgcolor: "action.hover" },
        bgcolor:
          theme.palette.mode === "light"
            ? `${theme.palette.primary.main}08`
            : `${theme.palette.primary.main}15`,
        width: "100%",
      }}
      onClick={() => setIsEditing(true)}
    >
      <CardContent
        sx={{
          py: 1,
          px: 1.5,
          "&:last-child": { pb: 1 },
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Typography
          variant="body2"
          sx={{
            fontFamily: "monospace",
            color: "primary.main",
            fontWeight: fontWeights.bold,
          }}
        >
          {value}
        </Typography>
        <EditIcon
          sx={{ fontSize: 16, color: "action.active", ml: 1, flexShrink: 0 }}
        />
      </CardContent>
    </Card>
  );
};

export default NumberEditor;
