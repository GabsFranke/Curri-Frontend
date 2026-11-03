"use client";

import React, { useState, useRef, useEffect } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import StopRoundedIcon from "@mui/icons-material/StopRounded";
import Tooltip from "@mui/material/Tooltip";
import FlashOnIcon from "@mui/icons-material/FlashOn";
import PsychologyIcon from "@mui/icons-material/Psychology";
import Chip from "@mui/material/Chip";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import Paper from "@mui/material/Paper";
import Popper from "@mui/material/Popper";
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
import { ModelSelector } from "../ModelSelector";
import { ThinkingSelector } from "../ThinkingSelector";
import type { ThinkingLevel } from "@/types/modelConfig";
import { getFilledShade } from "@/styles/theme";

interface ChatInputProps {
  onSendMessage: (messageText: string) => void;
  onStopSending: () => void;
  isSending: boolean;
  disabled?: boolean;
  placeholder?: string;
  onSendFile: (file: File, messageText: string) => void;
  onError?: (message: string) => void; // Callback for validation errors

  selectedModelGroup: "fast" | "quality";
  onModelGroupChange: (group: "fast" | "quality") => void;

  // Model selection props
  selectedFastModelId?: string;
  selectedQualityModelId?: string;
  onFastModelChange: (modelId: string) => void;
  onQualityModelChange: (modelId: string) => void;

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

const MODEL_GROUPS = [
  { value: "fast", label: "Fast", hint: "Quicker and cheaper", Icon: FlashOnIcon },
  { value: "quality", label: "Quality", hint: "Slower, more careful", Icon: PsychologyIcon },
] as const;

interface ChatOptionsProps {
  disabled: boolean;
  selectedModelGroup: "fast" | "quality";
  onModelGroupChange: (group: "fast" | "quality") => void;
  activeModelId?: string;
  onModelChange: (modelId: string) => void;
}

/**
 * One small button for how Curri answers: Fast or Quality, and in advanced
 * mode the agent and the model. Its icon shows the current choice.
 */
function ChatOptions({ disabled, selectedModelGroup, onModelGroupChange, activeModelId, onModelChange }: ChatOptionsProps) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const advancedMode = useUserSettingsStore((state) => state.advancedMode);
  const current = MODEL_GROUPS.find((group) => group.value === selectedModelGroup) ?? MODEL_GROUPS[0];
  const CurrentIcon = current.Icon;

  const close = () => {
    setOpen(false);
    anchorRef.current?.focus();
  };

  return (
    <>
      <Tooltip title={open ? "" : `Chat options: ${current.label}`}>
        <IconButton
          ref={anchorRef}
          aria-label={`Chat options (${current.label})`}
          aria-haspopup="true"
          aria-expanded={open}
          aria-controls={open ? "chat-options" : undefined}
          onClick={() => setOpen(!open)}
          sx={iconButtonSx}
        >
          <CurrentIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      {/* In place, not portalled, so the phone sheet's focus trap keeps it; fixed, so the panel's overflow never clips it. */}
      <Popper
        open={open}
        anchorEl={anchorRef.current}
        placement="top-end"
        disablePortal
        popperOptions={{ strategy: "fixed" }}
        sx={(theme) => ({ zIndex: theme.zIndex.modal })}
      >
        <ClickAwayListener onClickAway={(event) => {
          if (anchorRef.current?.contains(event.target as Node)) return;
          setOpen(false);
        }}>
          <Paper
            id="chat-options"
            role="group"
            aria-label="Chat options"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                close();
              }
            }}
            sx={(theme) => ({
              mb: 1,
              p: 1.25,
              minWidth: 230,
              display: "flex",
              flexDirection: "column",
              gap: 1.25,
              border: 1,
              borderColor: "divider",
              borderRadius: `${theme.tokens.radius.lg}px`,
              boxShadow: theme.tokens.shadow.md,
            })}
          >
            <Box>
              <Typography variant="caption" component="div" sx={{ color: "text.secondary", mb: 0.75 }}>
                Answer with
              </Typography>
              <Box
                role="radiogroup"
                aria-label="Answer with"
                onKeyDown={(event: React.KeyboardEvent<HTMLElement>) => {
                  // Arrow keys move the choice, as in Segmented.
                  const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[event.key];
                  if (!step || disabled) return;
                  event.preventDefault();
                  const index = MODEL_GROUPS.findIndex((group) => group.value === selectedModelGroup);
                  const next = (Math.max(index, 0) + step + MODEL_GROUPS.length) % MODEL_GROUPS.length;
                  onModelGroupChange(MODEL_GROUPS[next].value);
                  event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
                }}
                sx={(theme) => ({ display: "flex", gap: 0.25, p: 0.375, borderRadius: `${theme.tokens.radius.sm + 3}px`, border: 1, borderColor: "divider", bgcolor: "background.default" })}
              >
                {MODEL_GROUPS.map(({ value, label, hint, Icon }) => {
                  const checked = value === selectedModelGroup;
                  return (
                    <Box
                      key={value}
                      component="button"
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      tabIndex={checked ? 0 : -1}
                      title={hint}
                      disabled={disabled}
                      autoFocus={checked}
                      onClick={() => onModelGroupChange(value)}
                      sx={(theme) => ({
                        ...theme.typography.caption,
                        flex: 1,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 0.5,
                        minHeight: 28,
                        px: 1.25,
                        border: 0,
                        borderRadius: `${theme.tokens.radius.sm}px`,
                        cursor: disabled ? "default" : "pointer",
                        color: checked ? "text.primary" : "text.secondary",
                        bgcolor: checked ? "background.alternate" : "transparent",
                        boxShadow: checked ? `0 0 0 1px ${theme.palette.divider}` : "none",
                        transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                        "&:disabled": { opacity: 0.6 },
                        "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
                      })}
                    >
                      <Icon fontSize="inherit" />
                      {label}
                    </Box>
                  );
                })}
              </Box>
            </Box>
            {advancedMode && (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
                <Typography variant="caption" component="div" sx={{ color: "text.secondary" }}>
                  Model
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
                  <ModelSelector
                    selectedModelGroup={selectedModelGroup}
                    selectedModelId={activeModelId}
                    onModelChange={onModelChange}
                    disabled={disabled}
                  />
                </Box>
              </Box>
            )}
          </Paper>
        </ClickAwayListener>
      </Popper>
    </>
  );
}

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
    placeholder = "Type your message...",
    onSendFile,
    onError,
    selectedModelGroup,
    onModelGroupChange,
    selectedFastModelId,
    selectedQualityModelId,
    onFastModelChange,
    onQualityModelChange,
    selectedThinkingLevel,
    onThinkingLevelChange,
  }) => {
    const theme = useTheme();
    const [inputText, setInputText] = useState("");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    // Get model configuration
    const { getModelById } = useModelConfig();

    // Get user settings from store
    const userFastModelId = useUserSettingsStore((state) => state.fastModelId);
    const userQualityModelId = useUserSettingsStore(
      (state) => state.qualityModelId
    );
    const userModelGroup = useUserSettingsStore((state) => state.modelGroup);

    // Track if we've initialized from user settings
    const initializedRef = useRef({
      fastModel: false,
      qualityModel: false,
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
        !initializedRef.current.modelGroup &&
        selectedModelGroup !== userModelGroup
      ) {
        onModelGroupChange(userModelGroup);
        initializedRef.current.modelGroup = true;
      }
    }, [userModelGroup, selectedModelGroup, onModelGroupChange]);

    // Get current active model
    const activeModelId =
      selectedModelGroup === "fast"
        ? selectedFastModelId
        : selectedQualityModelId;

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
            return "PDF file size exceeds 5MB limit.";
          }
          return null;
        }

        // Images require model support
        if (isImage) {
          if (!modelSupportsMedia) {
            return "The selected model does not support image attachments. Please select a different model or attach a PDF instead.";
          }

          if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
            return "Only PNG, JPEG, GIF, and WEBP images are supported.";
          }

          if (file.size > MAX_FILE_SIZE) {
            return "Image file size exceeds 5MB limit.";
          }
          return null;
        }

        return "Only PDF and image files are allowed.";
      },
      [modelSupportsMedia]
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
            deleteIcon={<CloseIcon aria-label={`Remove ${selectedFile.name}`} />}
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
            placeholder={disabled ? "Select or start a new chat." : placeholder}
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
              htmlInput: { "aria-label": "Message Curri" },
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
                Drop file here
              </Typography>
            </Box>
          )}

          <ThinkingSelector
            thinking={activeModel?.thinking}
            value={selectedThinkingLevel}
            onChange={(level) => onThinkingLevelChange?.(level)}
            disabled={disabled || isSending}
          />

          <ChatOptions
            disabled={disabled || isSending}
            selectedModelGroup={selectedModelGroup}
            onModelGroupChange={onModelGroupChange}
            activeModelId={activeModelId}
            onModelChange={(modelId) => {
              if (selectedModelGroup === "fast") {
                onFastModelChange(modelId);
              } else {
                onQualityModelChange(modelId);
              }
            }}
          />

          {allowFileAttachment && (
            <Tooltip
              title={
                !modelSupportsMedia
                  ? "Current model doesn't support image attachments"
                  : selectedFile
                  ? "Remove file"
                  : "Attach image or PDF"
              }
            >
              <Badge
                color="primary"
                variant="dot"
                invisible={!selectedFile}
                sx={{ "& .MuiBadge-badge": { top: 2, right: 2 } }}
              >
                <IconButton
                  aria-label={selectedFile ? "Remove file" : "Attach image or PDF"}
                  onClick={handleAttachClick}
                  disabled={isSending || disabled}
                  sx={(t) => ({
                    ...iconButtonSx(t),
                    ...(selectedFile && { color: "primary.text", bgcolor: "primary.soft" }),
                  })}
                >
                  <AttachFileIcon fontSize="small" data-testid="attach-file-icon" />
                </IconButton>
              </Badge>
            </Tooltip>
          )}

          {isSending ? (
            <Tooltip title="Stop">
              <IconButton
                aria-label="Stop"
                onClick={onStopSending}
                sx={(t) => ({
                  ...iconButtonSx(t),
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  "&:hover": { bgcolor: getFilledShade(t.palette.primary), color: "primary.contrastText" },
                })}
              >
                <StopRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip title={canSend ? "Send message" : ""}>
              <span>
                <IconButton
                  aria-label="Send"
                  onClick={handleSend}
                  disabled={!canSend}
                  sx={(t) => ({ ...iconButtonSx(t), color: "text.primary" })}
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
