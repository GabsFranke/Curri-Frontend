"use client";

import React from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";
import Tooltip from "@mui/material/Tooltip";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { SvgIconProps } from "@mui/material/SvgIcon";
import { Theme } from "@mui/material/styles";
import { SxProps } from "@mui/system";

export interface FormSubSectionProps {
  title: string;
  icon?: React.ElementType<SvgIconProps>;
  tooltip?: string;
  children: React.ReactNode;
  sx?: SxProps<Theme>;
  titleActions?: React.ReactNode;
  noDivider?: boolean; // If true, omits the bottom divider
  headerSx?: SxProps<Theme>; // Allow styling the header Box
  contentSx?: SxProps<Theme>; // Allow styling the content Box
}

const FormSubSection: React.FC<FormSubSectionProps> = ({
  title,
  icon: IconComponent,
  tooltip,
  children,
  sx = {},
  titleActions,
  noDivider = false,
  headerSx = {},
  contentSx = {},
}) => {
  const theme = useTheme();
  return (
    <Box sx={{ mb: theme.spacing(3), ...sx }}>
      {/* SubSection Header */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: theme.spacing(1),
          mb: theme.spacing(2), // Space between header and content
          ...headerSx,
        }}
      >
        {IconComponent && (
          <IconComponent color="primary" sx={{ fontSize: "1.5rem" }} />
        )}
        <Typography
          variant="h6"
          component="h3" // More semantic if these are sub-headings within a form
          sx={{
            fontWeight: theme.typography.fontWeightBold,
            color: "primary.main",
            flexGrow: 1, // Title takes available space
          }}
        >
          {title}
        </Typography>
        {tooltip && (
          <Tooltip title={tooltip}>
            <InfoOutlinedIcon
              fontSize="small"
              color="action"
              sx={{ ml: theme.spacing(0.5) }}
            />
          </Tooltip>
        )}
        {titleActions && <Box sx={{ ml: "auto" }}>{titleActions}</Box>}
      </Box>

      {/* SubSection Content */}
      <Box sx={contentSx}>{children}</Box>

      {!noDivider && <Divider sx={{ mt: theme.spacing(3) }} />}
    </Box>
  );
};

export default FormSubSection;
