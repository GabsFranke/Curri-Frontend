import React from "react";
import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";

interface TableViewProps {
  data: Record<string, unknown>;
}

const TableView: React.FC<TableViewProps> = ({ data }) => {
  const theme = useTheme();

  const flattenObject = (
    obj: Record<string, unknown> | null | undefined,
    prefix = ""
  ): Record<string, unknown> => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return {};
    }
    const flattened: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      const newKey = prefix ? `${prefix}.${key}` : key;
      if (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
      ) {
        Object.assign(
          flattened,
          flattenObject(value as Record<string, unknown>, newKey)
        );
      } else {
        flattened[newKey] = value;
      }
    }
    return flattened;
  };

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return (
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ textAlign: "center", p: theme.spacing(2) }}
      >
        Metadata is not a valid object.
      </Typography>
    );
  }

  const flattenedData = flattenObject(data);

  if (Object.keys(flattenedData).length === 0) {
    return (
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ textAlign: "center", p: theme.spacing(2) }}
      >
        Metadata object is empty or contains no displayable fields.
      </Typography>
    );
  }

  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small">
        <TableHead>
          <TableRow sx={{ bgcolor: theme.palette.background.default }}>
            {" "}
            <TableCell sx={{ fontWeight: "bold" }}>Field</TableCell>
            <TableCell sx={{ fontWeight: "bold" }}>Details</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {Object.entries(flattenedData).map(([key, value]) => {
            let displayValueNode: React.ReactNode;

            if (value === null) {
              displayValueNode = (
                <Typography variant="caption" sx={{ fontStyle: "italic" }}>
                  null
                </Typography>
              );
            } else if (Array.isArray(value)) {
              if (value.length === 0) {
                displayValueNode = (
                  <Typography variant="caption">[] (empty array)</Typography>
                );
              } else {
                displayValueNode = (
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: theme.spacing(0.5),
                    }}
                  >
                    {" "}
                    {value.map((item, index) => {
                      let chipLabel;
                      if (item === null) chipLabel = "null";
                      else if (typeof item === "object")
                        chipLabel = Array.isArray(item) ? "[...]" : "{...}";
                      else chipLabel = String(item);
                      return (
                        <Chip
                          key={index}
                          label={chipLabel}
                          size="small"
                          variant="outlined"
                        />
                      );
                    })}
                  </Box>
                );
              }
            } else if (typeof value === "object") {
              displayValueNode = `{${Object.keys(value).length} keys}`;
            } else if (typeof value === "boolean") {
              displayValueNode = value.toString();
            } else {
              displayValueNode = String(value);
            }

            return (
              <TableRow
                key={key}
                sx={{ "&:hover": { bgcolor: "action.hover" } }}
              >
                <TableCell
                  sx={{
                    fontFamily: "monospace",
                    fontSize: "0.875rem",
                    whiteSpace: "nowrap",
                    verticalAlign: "top",
                  }}
                >
                  {key}
                </TableCell>
                <TableCell sx={{ verticalAlign: "top" }}>
                  {" "}
                  {displayValueNode}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default TableView;
