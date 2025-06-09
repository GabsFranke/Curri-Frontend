import React from "react";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";

type NullEditorProps = Record<string, never>;

const NullEditor: React.FC<NullEditorProps> = () => {
  return (
    <Card variant="outlined" sx={{ bgcolor: "grey.100", width: "fit-content" }}>
      <CardContent sx={{ py: 1, px: 1.5, "&:last-child": { pb: 1 } }}>
        <Typography
          variant="body2"
          sx={{ fontStyle: "italic", color: "text.secondary" }}
        >
          null
        </Typography>
      </CardContent>
    </Card>
  );
};

export default NullEditor;
