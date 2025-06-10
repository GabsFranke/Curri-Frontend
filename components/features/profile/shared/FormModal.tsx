"use client";

import React from "react";
import Modal from "@mui/material/Modal";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import { SvgIconProps } from "@mui/material/SvgIcon";
import { Theme } from "@mui/material/styles";
import { SxProps } from "@mui/system";

// Default modal style
const defaultModalStyle: SxProps<Theme> = {
  position: "absolute" as "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  width: { xs: "95%", sm: "85%", md: "700px", lg: "800px" }, // Standard responsive width
  maxWidth: "calc(100% - 32px)", // Ensure padding from viewport edges
  maxHeight: "90vh",
  bgcolor: "background.paper",
  borderRadius: 3, // Consistent rounded corners
  boxShadow: 24, // Standard shadow
  display: "flex",
  flexDirection: "column", // To allow header and content to stack and content to scroll
  outline: "none", // Remove default focus outline on modal
};

const modalHeaderStyle: SxProps<Theme> = {
  p: { xs: 2, sm: 3, md: 3 }, // Standardized padding for header
  textAlign: "center",
  flexShrink: 0, // Header should not shrink
};

const modalContentStyle: SxProps<Theme> = {
  p: { xs: 2, sm: 3, md: 3 }, // Standardized padding for content
  pt: 0, // No top padding for content if header has bottom padding or divider
  overflowY: "auto", // Content area scrolls if needed
  flexGrow: 1, // Content area takes available space
};

export interface FormModalProps {
  isOpen: boolean;
  onClose: (
    event?: {},
    reason?: "backdropClick" | "escapeKeyDown" | "closeButtonClick"
  ) => void;
  title: string;
  subtitle?: string;
  icon?: React.ElementType<SvgIconProps>;
  children: React.ReactNode; // The actual form component
  modalStyleOverride?: SxProps<Theme>;
  hideBackdrop?: boolean;
  disableEscapeKeyDown?: boolean;
  ariaTitleId?: string; // For accessibility
  ariaDescriptionId?: string; // For accessibility
}

const FormModal: React.FC<FormModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon: IconComponent,
  children,
  modalStyleOverride,
  hideBackdrop = false,
  disableEscapeKeyDown = false,
  ariaTitleId = "form-modal-title",
  ariaDescriptionId = "form-modal-description",
}) => {
  const handleClose = (
    event?: {},
    reason?: "backdropClick" | "escapeKeyDown" | "closeButtonClick"
  ) => {
    if (onClose) {
      onClose(event, reason);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      aria-labelledby={ariaTitleId}
      aria-describedby={ariaDescriptionId}
      BackdropProps={{
        invisible: hideBackdrop,
      }}
      disableEscapeKeyDown={disableEscapeKeyDown}
    >
      <Box sx={{ ...defaultModalStyle, ...modalStyleOverride }}>
        {/* Modal Header */}
        <Box sx={modalHeaderStyle}>
          <IconButton
            aria-label="close"
            onClick={() => handleClose({}, "closeButtonClick")}
            sx={{
              position: "absolute",
              right: 8,
              top: 8,
              color: (theme) => theme.palette.grey[500],
            }}
          >
            <CloseIcon />
          </IconButton>
          {IconComponent && (
            <IconComponent
              sx={{ fontSize: "2.5rem", mb: 1, color: "primary.main" }}
            />
          )}
          <Typography
            variant="h4"
            component="h1"
            gutterBottom={!subtitle} // Only add gutterBottom if no subtitle
            sx={{
              fontWeight: 600,
              color: "primary.main",
              // display: "flex", // Not needed if icon is above
              // alignItems: "center",
              // justifyContent: "center",
              // gap: 2,
            }}
            id={ariaTitleId}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography
              variant="body1"
              color="text.secondary"
              id={ariaDescriptionId}
              sx={{ mb: 1 }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>
        <Divider />
        {/* Content Area */}
        <Box sx={modalContentStyle}>{children}</Box>
      </Box>
    </Modal>
  );
};

export default FormModal;
