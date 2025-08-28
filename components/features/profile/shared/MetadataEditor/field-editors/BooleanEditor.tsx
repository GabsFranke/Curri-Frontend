import React from "react";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import { useTheme } from "@mui/material/styles";
import { stylePatterns, getColorWithOpacity } from "@/styles/themeUtils";
import { setNestedValue } from "../utils";

interface BooleanEditorProps {
  value: boolean;
  path: (string | number)[];
  parentData: unknown;
  onUpdate: (newRootData: unknown) => void;
}

const BooleanEditor: React.FC<BooleanEditorProps> = ({
  value,
  path,
  parentData,
  onUpdate,
}) => {
  const theme = useTheme();

  const handleToggle = () => {
    const newData = JSON.parse(JSON.stringify(parentData));
    setNestedValue(newData, path, !value);
    onUpdate(newData);
  };

  return (
    <Card
      variant="outlined"
      sx={{
        ...stylePatterns.card(theme),
        bgcolor: value
          ? getColorWithOpacity(theme, "success.main", 0.1)
          : getColorWithOpacity(theme, "error.main", 0.1),
        width: "fit-content",
      }}
    >
      <CardContent sx={{ py: 0.5, px: 1.5, "&:last-child": { pb: 0.5 } }}>
        <FormControlLabel
          control={
            <Switch checked={value} onChange={handleToggle} size="small" />
          }
          label={value ? "true" : "false"}
          sx={{ m: 0 }}
        />
      </CardContent>
    </Card>
  );
};

export default BooleanEditor;
