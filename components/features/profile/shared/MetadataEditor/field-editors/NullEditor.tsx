import React from "react";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { stylePatterns, getColorWithOpacity } from "@/styles/themeUtils";

type NullEditorProps = Record<string, never>;

const NullEditor: React.FC<NullEditorProps> = () => {
  const theme = useTheme();

  return (
    <Card
      variant="outlined"
      sx={{
        ...stylePatterns.card(theme),
        bgcolor:
          theme.palette.mode === "light"
            ? getColorWithOpacity(theme, "text.primary", 0.05)
            : getColorWithOpacity(theme, "text.primary", 0.1),
        width: "fit-content",
      }}
    >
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
