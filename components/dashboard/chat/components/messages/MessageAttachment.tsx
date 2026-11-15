"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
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
import { intlLocale } from "@/lib/i18n/format";
import type { ChatAttachment } from "../../attachments";

/** The side of a thumbnail in a row of several attachments, in px. */
const THUMBNAIL_SIZE = 96;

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
  const t = useTranslations("chat");
  const locale = useLocale();
  const theme = useTheme();
  const { getAttachmentUrl } = useApiClient();
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [imageError, setImageError] = useState(false);

  // A new stored file gets its own try; a failed one is not fetched again until then (a reload retries).
  useEffect(() => {
    setImageError(false);
  }, [attachment.storageKey]);

  // Use tempUrl if available (optimistic display), otherwise fetch from storage
  useEffect(() => {
    // If we have a temp URL, use it immediately
    if (attachment.tempUrl) {
      setAttachmentUrl(attachment.tempUrl);
      return; // Don't add cleanup here - we'll handle it separately
    }

    // Otherwise, fetch from storage if we have a storage key
    if (attachment.storageKey && !attachmentUrl && !loadingUrl && !imageError) {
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
  }, [attachment, attachmentUrl, loadingUrl, imageError, getAttachmentUrl]);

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

  const oneDecimal = (value: number) =>
    value.toLocaleString(intlLocale(locale), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fileSize =
    attachment.size < 1024
      ? t("attachment.sizeBytes", { size: attachment.size })
      : attachment.size < 1024 * 1024
        ? t("attachment.sizeKb", { size: oneDecimal(attachment.size / 1024) })
        : t("attachment.sizeMb", { size: oneDecimal(attachment.size / (1024 * 1024)) });

  if (attachment.type === "image" && imageError) {
    return (
      <Chip
        icon={<ImageIcon fontSize="small" />}
        label={t("attachment.failedToLoad", { filename: attachment.filename })}
        color="error"
        variant="outlined"
        sx={{ maxWidth: "100%" }}
      />
    );
  }

  if (attachment.type === "image" && attachmentUrl) {
    return (
      <>
        <ButtonBase
          onClick={() => setIsLightboxOpen(true)}
          aria-label={t("attachment.openImage", { filename: attachment.filename })}
          sx={{
            display: "block",
            maxWidth: "100%",
            borderRadius: `${theme.tokens.radius.md}px`,
            "&:hover img": { opacity: 0.85 },
            "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          }}
        >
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
              transition: "opacity 0.2s",
              ...(thumbnail
                ? { width: THUMBNAIL_SIZE, height: THUMBNAIL_SIZE, objectFit: "cover" }
                : { maxWidth: "100%", maxHeight: 300 }),
            }}
          />
        </ButtonBase>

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
            role="dialog"
            aria-modal="true"
            aria-label={attachment.filename}
            tabIndex={-1}
            sx={{
              position: "relative",
              maxWidth: "90vw",
              maxHeight: "90vh",
              outline: "none",
            }}
            onClick={() => setIsLightboxOpen(false)}
          >
            <IconButton
              aria-label={t("attachment.closeImage")}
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
      label={t("attachment.fileChip", { filename: attachment.filename, size: fileSize })}
      onClick={() => attachmentUrl && window.open(attachmentUrl, "_blank", "noopener,noreferrer")}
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
