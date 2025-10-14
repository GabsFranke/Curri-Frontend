"use client";

import React from "react";
import { useTheme } from "@mui/material/styles";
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
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  width: { xs: "95%", sm: "85%", md: "700px", lg: "800px" },
  maxWidth: "calc(100% - 32px)",
  maxHeight: "90vh",
  bgcolor: "background.paper",
  borderRadius: (theme) => theme.shape.borderRadius,
  boxShadow: (theme) => theme.shadows[12],
  display: "flex",
  flexDirection: "column",
  outline: "none",
};

const modalHeaderStyle: SxProps<Theme> = {
  p: { xs: 2, sm: 3, md: 3 },
  textAlign: "center",
  flexShrink: 0,
};

const modalContentStyle: SxProps<Theme> = {
  p: { xs: 2, sm: 3, md: 3 },
  pt: 0,
  overflowY: "auto",
  flexGrow: 1,
};

export interface FormModalProps {
  isOpen: boolean;
  onClose: (
    event?: object,
    reason?: "backdropClick" | "escapeKeyDown" | "closeButtonClick"
  ) => void;
  title: string;
  subtitle?: string;
  icon?: React.ElementType<SvgIconProps>;
  children: React.ReactNode;
  modalStyleOverride?: SxProps<Theme>;
  hideBackdrop?: boolean;
  disableEscapeKeyDown?: boolean;
  ariaTitleId?: string;
  ariaDescriptionId?: string;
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
  const theme = useTheme();
  const handleClose = (
    event?: object,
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
            onClick={() => handleClose(undefined, "closeButtonClick")}
            sx={(theme) => ({
              position: "absolute",
              right: theme.spacing(1),
              top: theme.spacing(1),
              color: theme.palette.grey[500],
            })}
          >
            <CloseIcon />
          </IconButton>
          {IconComponent && (
            <IconComponent
              sx={(theme) => ({
                fontSize: "2.5rem",
                mb: theme.spacing(1),
                color: "primary.main",
              })}
            />
          )}
          <Typography
            variant="h4"
            component="h1"
            gutterBottom={!subtitle}
            sx={{
              fontWeight: theme.typography.fontWeightBold,
              color: "primary.main",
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
              sx={(theme) => ({ mb: theme.spacing(1) })}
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
