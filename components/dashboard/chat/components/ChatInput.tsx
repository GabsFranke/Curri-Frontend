"use client";

import React, { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import StopRoundedIcon from "@mui/icons-material/StopRounded";
import Tooltip from "@mui/material/Tooltip";
import Chip from "@mui/material/Chip";
import { useTheme, type Theme } from "@mui/material/styles";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import Badge from "@mui/material/Badge";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import ImageIcon from "@mui/icons-material/Image";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { useModelConfig } from "@/hooks/useModelConfig";
import ChatContextChips from "./ChatContextChips";
import { modelIdForGroup, type ModelGroup } from "@/lib/modelLevels";
import ChatOptions from "./ChatOptions";
import type { ThinkingLevel } from "@/types/modelConfig";
import { getFilledShade } from "@/styles/theme";

/** What the user sent that the server refused: it goes back to the input, file included. */
export interface ReturnedInput {
  text: string;
  file?: File;
}

interface ChatInputProps {
  onSendMessage: (messageText: string) => void;
  onStopSending: () => void;
  isSending: boolean;
  disabled?: boolean;
  placeholder?: string;
  onSendFile: (file: File, messageText: string) => void;
  onError?: (message: string) => void; // Callback for validation errors
  /** A refused message to put back; `onReturnedTaken` runs once it is in the input. */
  returned?: ReturnedInput | null;
  onReturnedTaken?: () => void;

  selectedModelGroup: ModelGroup;
  onModelGroupChange: (group: ModelGroup) => void;

  // Model selection props
  selectedFastModelId?: string;
  selectedQualityModelId?: string;
  selectedBestModelId?: string;
  onFastModelChange: (modelId: string) => void;
  onQualityModelChange: (modelId: string) => void;
  onBestModelChange: (modelId: string) => void;

  // Thinking level (undefined means the active model's default)
  selectedThinkingLevel?: ThinkingLevel;
  onThinkingLevelChange?: (level: ThinkingLevel) => void;
}

const IconButtonSize = 30;

/** The composer's square icon buttons: 30px, a quiet fill. */
const iconButtonSx = (theme: Theme) => ({
  width: IconButtonSize,
  height: IconButtonSize,
  flex: "none",
  borderRadius: `${theme.tokens.radius.sm + 2}px`,
  color: "text.secondary",
  bgcolor: "background.alternate",
  "&:hover": { bgcolor: "background.alternate", color: "text.primary" },
  "&.Mui-disabled": { bgcolor: "background.alternate", color: "text.disabled" },
});

// Constants for file validation (moved outside component for performance)
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp",
];

const ChatInput: React.FC<ChatInputProps> = React.memo(
  ({
    onSendMessage,
    onStopSending,
    isSending,
    disabled = false,
    placeholder,
    onSendFile,
    onError,
    returned,
    onReturnedTaken,
    selectedModelGroup,
    onModelGroupChange,
    selectedFastModelId,
    selectedQualityModelId,
    selectedBestModelId,
    onFastModelChange,
    onQualityModelChange,
    onBestModelChange,
    selectedThinkingLevel,
    onThinkingLevelChange,
  }) => {
    const t = useTranslations("chat");
    const theme = useTheme();
    const [inputText, setInputText] = useState("");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    // A refused message comes back; anything typed meanwhile stays after it.
    useEffect(() => {
      if (!returned) return;
      setInputText((current) => (current.trim() ? `${returned.text}
${current}` : returned.text));
      if (returned.file) setSelectedFile(returned.file);
      onReturnedTaken?.();
    }, [returned, onReturnedTaken]);

    // Get model configuration
    const { getModelById } = useModelConfig();

    // Get user settings from store
    const userFastModelId = useUserSettingsStore((state) => state.fastModelId);
    const userQualityModelId = useUserSettingsStore(
      (state) => state.qualityModelId
    );
    const userBestModelId = useUserSettingsStore((state) => state.bestModelId);
    const userModelGroup = useUserSettingsStore((state) => state.modelGroup);

    // Track if we've initialized from user settings
    const initializedRef = useRef({
      fastModel: false,
      qualityModel: false,
      bestModel: false,
      modelGroup: false,
    });

    // Sync with user settings ONLY on initial mount
    useEffect(() => {
      if (
        !initializedRef.current.fastModel &&
        !selectedFastModelId &&
        userFastModelId
      ) {
        onFastModelChange(userFastModelId);
        initializedRef.current.fastModel = true;
      }
    }, [userFastModelId, selectedFastModelId, onFastModelChange]);

    useEffect(() => {
      if (
        !initializedRef.current.qualityModel &&
        !selectedQualityModelId &&
        userQualityModelId
      ) {
        onQualityModelChange(userQualityModelId);
        initializedRef.current.qualityModel = true;
      }
    }, [userQualityModelId, selectedQualityModelId, onQualityModelChange]);

    useEffect(() => {
      if (
        !initializedRef.current.bestModel &&
        !selectedBestModelId &&
        userBestModelId
      ) {
        onBestModelChange(userBestModelId);
        initializedRef.current.bestModel = true;
      }
    }, [userBestModelId, selectedBestModelId, onBestModelChange]);

    // Checks once, whatever the outcome: a chat already on the default must not be pulled back to it when the user picks another level.
    useEffect(() => {
      if (initializedRef.current.modelGroup) return;
      initializedRef.current.modelGroup = true;
      if (selectedModelGroup !== userModelGroup) onModelGroupChange(userModelGroup);
    }, [userModelGroup, selectedModelGroup, onModelGroupChange]);

    // Get current active model
    const activeModelId = modelIdForGroup(selectedModelGroup, {
      fastModelId: selectedFastModelId,
      qualityModelId: selectedQualityModelId,
      bestModelId: selectedBestModelId,
    });

    const activeModel = getModelById(activeModelId || "");
    const modelSupportsMedia = activeModel?.supportsMedia ?? true;

    // PDFs are always allowed (backend pre-processes them)
    // Images require model support
    const allowFileAttachment = true;

    // Validate file type and size (memoized for performance)
    const validateFile = React.useCallback(
      (file: File): string | null => {
        const isPdf = file.type === "application/pdf";
        const isImage = file.type.startsWith("image/");

        // PDFs are always allowed (backend pre-processes them)
        if (isPdf) {
          if (file.size > MAX_FILE_SIZE) {
            return t("input.pdfTooBig");
          }
          return null;
        }

        // Images require model support
        if (isImage) {
          if (!modelSupportsMedia) {
            return t("input.noImageSupport");
          }

          if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
            return t("input.imageTypes");
          }

          if (file.size > MAX_FILE_SIZE) {
            return t("input.imageTooBig");
          }
          return null;
        }

        return t("input.fileTypes");
      },
      [modelSupportsMedia, t]
    );

    const handleFileSelection = (file: File) => {
      const error = validateFile(file);
      if (error) {
        onError?.(error);
        return;
      }
      setSelectedFile(file);
    };

    const handleAttachClick = () => {
      if (selectedFile) {
        setSelectedFile(null);
      } else {
        fileInputRef.current?.click();
      }
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        handleFileSelection(file);
      }

      // Reset the file input value to allow selecting the same file again
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    };

    // Handle paste events
    const handlePaste = (event: React.ClipboardEvent) => {
      // Like Attach and drop: no new file while Curri works.
      if (!allowFileAttachment || disabled || isSending) return;

      const items = event.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];

        // Handle image paste
        if (item.type.startsWith("image/")) {
          event.preventDefault();
          const file = item.getAsFile();
          if (file) {
            handleFileSelection(file);
          }
          break;
        }
      }
    };

    // Handle drag and drop with counter to prevent flickering
    const dragCounterRef = useRef(0);

    const handleDragEnter = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (!allowFileAttachment || disabled || isSending) return;

      dragCounterRef.current++;
      if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
        setIsDragging(true);
      }
    };

    const handleDragLeave = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Never below 0: a drag that entered while Curri worked was not counted.
      dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
      if (dragCounterRef.current === 0) {
        setIsDragging(false);
      }
    };

    const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (!allowFileAttachment || disabled || isSending) {
        e.dataTransfer.dropEffect = "none";
        return;
      }

      e.dataTransfer.dropEffect = "copy";
    };

    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      dragCounterRef.current = 0;
      setIsDragging(false);

      if (!allowFileAttachment || disabled || isSending) return;

      const files = e.dataTransfer?.files;
      if (files && files.length > 0) {
        handleFileSelection(files[0]);
      }
    };

    const handleSend = () => {
      if (isSending || disabled) return;

      if (selectedFile) {
        onSendFile(selectedFile, inputText);
        setInputText("");
        setSelectedFile(null);
      } else if (inputText.trim() !== "") {
        onSendMessage(inputText);
        setInputText("");
      }
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        handleSend();
      }
    };

    // Get file icon
    const getFileIcon = () => {
      if (!selectedFile) return null;

      if (selectedFile.type === "application/pdf") {
        return <PictureAsPdfIcon fontSize="small" />;
      }
      if (selectedFile.type.startsWith("image/")) {
        return <ImageIcon fontSize="small" />;
      }
      return <AttachFileIcon fontSize="small" />;
    };

    const canSend = !isSending && !disabled && (inputText.trim() !== "" || !!selectedFile);

    return (
      <Box sx={{ display: "flex", flexDirection: "column", position: "relative", gap: 1 }}>
        {/* Hidden file input */}
        <input
          type="file"
          accept=".pdf,image/png,image/jpeg,image/jpg,image/gif,image/webp"
          ref={fileInputRef}
          onChange={handleFileChange}
          style={{ display: "none" }}
          data-testid="chat-file-input"
        />

        {/* The items the next message carries */}
        <ChatContextChips />

        {/* The attached file */}
        {selectedFile && (
          <Chip
            icon={getFileIcon() || undefined}
            label={selectedFile.name}
            onDelete={() => setSelectedFile(null)}
            deleteIcon={<CloseIcon aria-label={t("input.removeNamed", { name: selectedFile.name })} />}
            size="small"
            sx={{
              alignSelf: "flex-start",
              maxWidth: "100%",
              bgcolor: "primary.soft",
              border: 1,
              borderColor: "primary.line",
              "& .MuiChip-label": { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
            }}
          />
        )}

        {/* One row: the input, the options, attach, and Send (Stop while a run is active) */}
        <Box
          data-testid="composer"
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          sx={{
            display: "flex",
            alignItems: "flex-end",
            gap: 0.75,
            position: "relative",
            p: 0.75,
            pl: 1.5,
            borderRadius: `${theme.tokens.radius.md + 1}px`,
            border: 1,
            borderStyle: isDragging ? "dashed" : "solid",
            borderColor: isDragging ? "primary.main" : "divider",
            bgcolor: isDragging ? "primary.soft" : "background.paper",
            transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "&:focus-within": { borderColor: "primary.main" },
          }}
        >
          <TextField
            fullWidth
            variant="standard"
            placeholder={disabled ? t("input.disabledPlaceholder") : (placeholder ?? t("input.placeholder"))}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onBlur={(e) => setInputText(e.target.value.trim())}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            disabled={disabled}
            multiline
            minRows={1}
            maxRows={5}
            slotProps={{
              input: { disableUnderline: true },
              htmlInput: { "aria-label": t("input.label") },
            }}
            sx={{
              m: 0,
              flex: 1,
              minWidth: 0,
              alignSelf: "center",
              "& .MuiInputBase-root": { ...theme.typography.body2, py: 0.5 },
            }}
          />

          {/* Drag overlay */}
          {isDragging && (
            <Box
              sx={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 2,
                pointerEvents: "none",
              }}
            >
              <Typography variant="body2" sx={{ color: "primary.text", fontWeight: 600 }}>
                {t("input.dropHere")}
              </Typography>
            </Box>
          )}

          <ChatOptions
            disabled={disabled || isSending}
            selectedModelGroup={selectedModelGroup}
            onModelGroupChange={onModelGroupChange}
            activeModelId={activeModelId}
            onModelChange={(modelId) => {
              if (selectedModelGroup === "fast") {
                onFastModelChange(modelId);
              } else if (selectedModelGroup === "best") {
                onBestModelChange(modelId);
              } else {
                onQualityModelChange(modelId);
              }
            }}
            thinking={activeModel?.thinking}
            thinkingLevel={selectedThinkingLevel}
            onThinkingLevelChange={(level) => onThinkingLevelChange?.(level)}
          />

          {allowFileAttachment && (
            <Tooltip
              title={
                !modelSupportsMedia
                  ? t("input.noImageSupportTooltip")
                  : selectedFile
                  ? t("input.removeFile")
                  : t("input.attach")
              }
            >
              <Badge
                color="primary"
                variant="dot"
                invisible={!selectedFile}
                sx={{ "& .MuiBadge-badge": { top: 2, right: 2 } }}
              >
                <IconButton
                  aria-label={selectedFile ? t("input.removeFile") : t("input.attach")}
                  onClick={handleAttachClick}
                  disabled={isSending || disabled}
                  sx={(muiTheme) => ({
                    ...iconButtonSx(muiTheme),
                    ...(selectedFile && { color: "primary.text", bgcolor: "primary.soft" }),
                  })}
                >
                  <AttachFileIcon fontSize="small" data-testid="attach-file-icon" />
                </IconButton>
              </Badge>
            </Tooltip>
          )}

          {isSending ? (
            <Tooltip title={t("input.stop")}>
              <IconButton
                aria-label={t("input.stop")}
                onClick={onStopSending}
                sx={(muiTheme) => ({
                  ...iconButtonSx(muiTheme),
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  "&:hover": { bgcolor: getFilledShade(muiTheme.palette.primary), color: "primary.contrastText" },
                })}
              >
                <StopRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip title={canSend ? t("input.sendMessage") : ""}>
              <span>
                <IconButton
                  aria-label={t("input.send")}
                  onClick={handleSend}
                  disabled={!canSend}
                  sx={(muiTheme) => ({ ...iconButtonSx(muiTheme), color: "text.primary" })}
                >
                  <ArrowUpwardIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          )}
        </Box>
      </Box>
    );
  }
);

ChatInput.displayName = "ChatInput";

export default ChatInput;
