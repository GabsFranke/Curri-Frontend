"use client";

import React, { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { alpha, useTheme } from "@mui/material/styles";
import { MessageComponentProps } from "../../types/chat.types";
import { format } from "date-fns";
import Chip from "@mui/material/Chip";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import ImageIcon from "@mui/icons-material/Image";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import CircularProgress from "@mui/material/CircularProgress";
import Modal from "@mui/material/Modal";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import { useApiClient } from "@/hooks/useApiClient";
import { messageInSx } from "../turn/CurriRow";

interface UserMessageProps extends MessageComponentProps {
  isLastInGroup?: boolean;
  /** Under the text, inside the bubble: the context the message carried. */
  context?: React.ReactNode;
  /** Fades in as it arrives (off with reduced motion). */
  animate?: boolean;
}

interface AttachmentMetadata {
  type: "image" | "pdf";
  filename: string;
  mimeType: string;
  storageKey: string;
  size: number;
  tempUrl?: string; // Temporary blob URL for optimistic display
}

/** The user's message: a bubble on the right with its attachment, its text and the context it carried. */
const UserMessage: React.FC<UserMessageProps> = ({
  message,
  context,
  animate = false,
}) => {
  const theme = useTheme();
  const { getAttachmentUrl } = useApiClient();
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Extract attachment metadata from message metadata
  const attachment = message.metadata?.attachment as
    | AttachmentMetadata
    | undefined;

  // Use tempUrl if available (optimistic display), otherwise fetch from storage
  useEffect(() => {
    if (!attachment) {
      setAttachmentUrl(null);
      return;
    }

    // If we have a temp URL, use it immediately
    if (attachment.tempUrl) {
      setAttachmentUrl(attachment.tempUrl);
      return; // Don't add cleanup here - we'll handle it separately
    }

    // Otherwise, fetch from storage if we have a storage key
    if (attachment.storageKey && !attachmentUrl && !loadingUrl) {
      setLoadingUrl(true);
      getAttachmentUrl(attachment.storageKey)
        .then((url) => {
          setAttachmentUrl(url);
        })
        .catch((error) => {
          console.error("Failed to load attachment URL:", error);
          setImageError(true);
        })
        .finally(() => {
          setLoadingUrl(false);
        });
    }
  }, [attachment, attachmentUrl, loadingUrl, getAttachmentUrl]);

  // Cleanup blob URLs only on unmount. An optimistic attachment (no storage
  // key yet) keeps its blob: a chat switch remounts the same message with it.
  const keepBlob = !attachment?.storageKey;
  useEffect(() => {
    return () => {
      if (!keepBlob && attachmentUrl && attachmentUrl.startsWith("blob:")) {
        URL.revokeObjectURL(attachmentUrl);
      }
    };
  }, [attachmentUrl, keepBlob]);

  const getFileIcon = () => {
    if (!attachment) return null;

    if (attachment.type === "pdf") {
      return <PictureAsPdfIcon fontSize="small" />;
    }
    if (attachment.type === "image") {
      return <ImageIcon fontSize="small" />;
    }
    return <AttachFileIcon fontSize="small" />;
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <Box
      data-testid="user-message"
      title={message.timestamp ? format(new Date(message.timestamp), "p") : undefined}
      sx={[
        (theme) => ({
          alignSelf: "flex-end",
          flexShrink: 0,
          maxWidth: "86%",
          minWidth: 0,
          px: 1.5,
          py: 1,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.alternate",
          borderRadius: `${theme.tokens.radius.md + 2}px ${theme.tokens.radius.md + 2}px ${theme.tokens.radius.sm - 2}px ${theme.tokens.radius.md + 2}px`,
        }),
        messageInSx(animate),
      ]}
    >
      <Box sx={{ textAlign: "left" }}>
        {/* Show attachment if present */}
        {attachment && (
          <Box sx={{ mb: 1 }}>
            {attachment.type === "image" && imageError ? (
              <Chip
                icon={<ImageIcon fontSize="small" />}
                label={`${attachment.filename} (Failed to load)`}
                color="error"
                variant="outlined"
              />
            ) : attachment.type === "image" && attachmentUrl && !imageError ? (
              <>
                <Box
                  component="img"
                  src={attachmentUrl}
                  alt={attachment.filename}
                  onError={() => {
                    console.error("Failed to load image:", attachmentUrl);
                    setImageError(true);
                  }}
                  onLoad={() => setImageError(false)}
                  sx={{
                    maxWidth: "100%",
                    maxHeight: 300,
                    borderRadius: `${theme.tokens.radius.md}px`,
                    cursor: "pointer",
                    transition: "opacity 0.2s",
                    "&:hover": {
                      opacity: 0.85,
                    },
                  }}
                  onClick={() => setIsLightboxOpen(true)}
                />

                {/* Lightbox Modal */}
                <Modal
                  open={isLightboxOpen}
                  onClose={() => setIsLightboxOpen(false)}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Box
                    sx={{
                      position: "relative",
                      maxWidth: "90vw",
                      maxHeight: "90vh",
                      outline: "none",
                    }}
                    onClick={() => setIsLightboxOpen(false)}
                  >
                    <IconButton
                      aria-label="Close image"
                      onClick={() => setIsLightboxOpen(false)}
                      sx={{
                        position: "absolute",
                        top: 8,
                        right: 8,
                        backgroundColor: alpha(theme.palette.common.black, 0.5),
                        color: theme.palette.common.white,
                        "&:hover": {
                          backgroundColor: alpha(theme.palette.common.black, 0.7),
                        },
                        zIndex: 1,
                      }}
                    >
                      <CloseIcon />
                    </IconButton>
                    <Box
                      component="img"
                      src={attachmentUrl}
                      alt={attachment.filename}
                      sx={{
                        maxWidth: "100%",
                        maxHeight: "90vh",
                        objectFit: "contain",
                        borderRadius: 1,
                      }}
                    />
                  </Box>
                </Modal>
              </>
            ) : attachment.type === "image" && !attachmentUrl ? (
              // Loading state for image
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 100,
                  backgroundColor: theme.palette.action.hover,
                  borderRadius: `${theme.tokens.radius.md}px`,
                }}
              >
                <CircularProgress size={24} />
              </Box>
            ) : (
              <Chip
                icon={
                  loadingUrl ? (
                    <CircularProgress size={16} />
                  ) : (
                    getFileIcon() || undefined
                  )
                }
                label={`${attachment.filename} (${formatFileSize(
                  attachment.size
                )})`}
                onClick={() =>
                  attachmentUrl && window.open(attachmentUrl, "_blank")
                }
                sx={{
                  maxWidth: "100%",
                  cursor: attachmentUrl ? "pointer" : "default",
                  backgroundColor: theme.palette.action.selected,
                  "&:hover": attachmentUrl
                    ? {
                        backgroundColor: theme.palette.action.hover,
                      }
                    : undefined,
                }}
              />
            )}
          </Box>
        )}

        {/* Message text */}
        {message.content &&
          (typeof message.content !== "string" ||
            message.content.trim() !== "") && (
            <Typography
              variant="body2"
              sx={{
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                color: theme.palette.text.primary,
              }}
            >
              {typeof message.content === "string"
                ? message.content
                : JSON.stringify(message.content)}
            </Typography>
          )}

        {context}
      </Box>
    </Box>
  );
};

export default UserMessage;
