"use client";

import React, { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Modal from "@mui/material/Modal";
import { alpha, useTheme } from "@mui/material/styles";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import CloseIcon from "@mui/icons-material/Close";
import ImageIcon from "@mui/icons-material/Image";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import { useApiClient } from "@/hooks/useApiClient";
import type { ChatAttachment } from "../../attachments";

/** The side of a thumbnail in a row of several attachments, in px. */
const THUMBNAIL_SIZE = 96;

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

interface MessageAttachmentProps {
  attachment: ChatAttachment;
  /** One of several attachments: an image shows as a small square thumbnail instead of at full width. */
  thumbnail?: boolean;
}

/**
 * One attachment of a user's message: an image (opens in a lightbox) or a
 * file chip. Its URL is the local preview while the message is optimistic,
 * else the signed URL of its stored file.
 */
export default function MessageAttachment({ attachment, thumbnail = false }: MessageAttachmentProps) {
  const theme = useTheme();
  const { getAttachmentUrl } = useApiClient();
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Use tempUrl if available (optimistic display), otherwise fetch from storage
  useEffect(() => {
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
  const keepBlob = !attachment.storageKey;
  useEffect(() => {
    return () => {
      if (!keepBlob && attachmentUrl && attachmentUrl.startsWith("blob:")) {
        URL.revokeObjectURL(attachmentUrl);
      }
    };
  }, [attachmentUrl, keepBlob]);

  const icon =
    attachment.type === "pdf" ? (
      <PictureAsPdfIcon fontSize="small" />
    ) : attachment.type === "image" ? (
      <ImageIcon fontSize="small" />
    ) : (
      <AttachFileIcon fontSize="small" />
    );

  if (attachment.type === "image" && imageError) {
    return (
      <Chip
        icon={<ImageIcon fontSize="small" />}
        label={`${attachment.filename} (Failed to load)`}
        color="error"
        variant="outlined"
        sx={{ maxWidth: "100%" }}
      />
    );
  }

  if (attachment.type === "image" && attachmentUrl) {
    return (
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
            display: "block",
            borderRadius: `${theme.tokens.radius.md}px`,
            cursor: "pointer",
            transition: "opacity 0.2s",
            "&:hover": {
              opacity: 0.85,
            },
            ...(thumbnail
              ? { width: THUMBNAIL_SIZE, height: THUMBNAIL_SIZE, objectFit: "cover" }
              : { maxWidth: "100%", maxHeight: 300 }),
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
    );
  }

  if (attachment.type === "image") {
    // Loading state for image
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: thumbnail ? THUMBNAIL_SIZE : 100,
          ...(thumbnail && { width: THUMBNAIL_SIZE }),
          backgroundColor: theme.palette.action.hover,
          borderRadius: `${theme.tokens.radius.md}px`,
        }}
      >
        <CircularProgress size={24} />
      </Box>
    );
  }

  return (
    <Chip
      icon={loadingUrl ? <CircularProgress size={16} /> : icon}
      label={`${attachment.filename} (${formatFileSize(attachment.size)})`}
      onClick={() => attachmentUrl && window.open(attachmentUrl, "_blank")}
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
  );
}
