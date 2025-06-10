import React from "react";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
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
  const handleToggle = () => {
    const newData = JSON.parse(JSON.stringify(parentData));
    setNestedValue(newData, path, !value);
    onUpdate(newData);
  };

  return (
    <Card
      variant="outlined"
      sx={{
        bgcolor: value ? "success.50" : "error.50",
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
