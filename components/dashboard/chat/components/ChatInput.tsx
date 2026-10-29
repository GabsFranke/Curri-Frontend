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
import Stack from "@mui/material/Stack";
import Chip from "@mui/material/Chip";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import Badge from "@mui/material/Badge";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import ImageIcon from "@mui/icons-material/Image";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { useModelConfig } from "@/hooks/useModelConfig";
import ChatContextChips from "./ChatContextChips";
import { AgentSelector } from "../AgentSelector";
import { ModelSelector } from "../ModelSelector";
import { getFilledShade } from "@/styles/theme";

interface ChatInputProps {
  sessionId?: string;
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
}

const IconButtonSize = 32;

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
    sessionId,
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
  }) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("md"));
    const [inputText, setInputText] = useState("");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    const textFieldRef = useRef<HTMLDivElement>(null);

    // Get model configuration
    const { getModelById } = useModelConfig();

    // Get user settings from store
    const userFastModelId = useUserSettingsStore((state) => state.fastModelId);
    const userQualityModelId = useUserSettingsStore(
      (state) => state.qualityModelId
    );
    const userModelGroup = useUserSettingsStore((state) => state.modelGroup);
    const advancedMode = useUserSettingsStore((state) => state.advancedMode);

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
      if (!allowFileAttachment) return;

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

      dragCounterRef.current--;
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

    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          position: "relative",
          gap: 1,
        }}
      >
        {/* Hidden file input */}
        <input
          type="file"
          accept=".pdf,image/png,image/jpeg,image/jpg,image/gif,image/webp"
          ref={fileInputRef}
          onChange={handleFileChange}
          style={{ display: "none" }}
        />

        {/* Context Chips - Shows pending context above input */}
        <ChatContextChips />

        {/* Composer: the input, attach, and Send (Stop while a run is active) */}
        <Box
          ref={textFieldRef}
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
            borderRadius: `${theme.tokens.radius.md}px`,
            border: isDragging ? "2px dashed" : 1,
            borderColor: isDragging ? "primary.main" : "divider",
            bgcolor: isDragging ? "primary.soft" : "background.paper",
            transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "&:focus-within": { borderColor: "primary.main" },
          }}
        >
          <Box sx={{ flexGrow: 1, minWidth: 0, position: "relative" }}>
            {/* File attachment indicator */}
            {selectedFile && (
              <Chip
                icon={getFileIcon() || undefined}
                label={selectedFile.name}
                onDelete={() => setSelectedFile(null)}
                deleteIcon={<CloseIcon />}
                size="small"
                sx={{
                  mt: 0.25,
                  mb: 0.5,
                  maxWidth: "100%",
                  bgcolor: "primary.soft",
                  border: 1,
                  borderColor: "primary.line",
                  "& .MuiChip-label": {
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  },
                }}
              />
            )}
            <TextField
              fullWidth
              variant="standard"
              placeholder={
                disabled ? "Select or start a new chat." : placeholder
              }
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onBlur={(e) => setInputText(e.target.value.trim())}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              disabled={isSending || disabled}
              multiline
              minRows={1}
              maxRows={5}
              slotProps={{
                input: { disableUnderline: true },
                htmlInput: { "aria-label": "Message Curri" },
              }}
              sx={{
                m: 0,
                "& .MuiInputBase-root": { ...theme.typography.body2, py: 0.75 },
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
          </Box>

          {allowFileAttachment && (
            <Tooltip
              title={
                !modelSupportsMedia
                  ? "Current model doesn't support file attachments"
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
                  onClick={handleAttachClick}
                  disabled={isSending || disabled}
                  sx={{
                    width: IconButtonSize,
                    height: IconButtonSize,
                    borderRadius: `${theme.tokens.radius.sm}px`,
                    color: selectedFile ? "primary.text" : "text.secondary",
                    bgcolor: selectedFile ? "primary.soft" : "transparent",
                    "&:hover": { bgcolor: "background.alternate" },
                  }}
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
                sx={{
                  width: IconButtonSize,
                  height: IconButtonSize,
                  borderRadius: `${theme.tokens.radius.sm}px`,
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  "&:hover": { bgcolor: getFilledShade(theme.palette.primary) },
                }}
              >
                <StopRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip
              title={
                disabled || (inputText.trim() === "" && !selectedFile)
                  ? ""
                  : "Send message"
              }
            >
              <span>
                <IconButton
                  aria-label="Send"
                  onClick={handleSend}
                  disabled={
                    isSending ||
                    disabled ||
                    (inputText.trim() === "" && !selectedFile)
                  }
                  sx={{
                    width: IconButtonSize,
                    height: IconButtonSize,
                    borderRadius: `${theme.tokens.radius.sm}px`,
                    bgcolor: "primary.main",
                    color: "primary.contrastText",
                    "&:hover": { bgcolor: getFilledShade(theme.palette.primary) },
                    "&.Mui-disabled": {
                      bgcolor: "background.alternate",
                      color: "text.disabled",
                    },
                  }}
                >
                  <ArrowUpwardIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          )}
        </Box>

        {/* Controls area */}
        <Stack direction="row" alignItems="center">
          {/* Model selection - only show if advanced mode is enabled */}
          {advancedMode && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                flex: 1,
              }}
            >
              {/* Agent Selector */}
              <AgentSelector disabled={disabled || isSending} sessionId={sessionId} />

              {/* Model Selector */}
              <ModelSelector
                selectedModelGroup={selectedModelGroup}
                selectedModelId={activeModelId}
                onModelChange={(modelId) => {
                  if (selectedModelGroup === "fast") {
                    onFastModelChange(modelId);
                  } else {
                    onQualityModelChange(modelId);
                  }
                }}
                disabled={disabled || isSending}
              />
            </Box>
          )}

          {/* Model group selection - always visible */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              justifyContent: isMobile ? "center" : "flex-end",
              flex: advancedMode ? undefined : 1,
            }}
          >
            <Stack direction="row" spacing={1}>
              <Tooltip title="Fast Model">
                <IconButton
                  onClick={() => onModelGroupChange("fast")}
                  disabled={disabled || isSending}
                  size={isMobile ? "medium" : "small"}
                  sx={{
                    minWidth: IconButtonSize,
                    width: IconButtonSize,
                    height: IconButtonSize,
                    backgroundColor:
                      selectedModelGroup === "fast"
                        ? theme.palette.primary.main
                        : theme.palette.action.hover,
                    color:
                      selectedModelGroup === "fast"
                        ? theme.palette.primary.contrastText
                        : theme.palette.text.secondary,
                    borderRadius: theme.spacing(1),
                    transition: "all 0.2s ease-in-out",
                    "&:hover": {
                      backgroundColor:
                        selectedModelGroup === "fast"
                          ? getFilledShade(theme.palette.primary)
                          : theme.palette.action.selected,
                      transform: "scale(1.05)",
                    },
                  }}
                >
                  <FlashOnIcon fontSize={isMobile ? "medium" : "small"} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Quality Model">
                <IconButton
                  onClick={() => onModelGroupChange("quality")}
                  disabled={disabled || isSending}
                  size={isMobile ? "medium" : "small"}
                  sx={{
                    minWidth: IconButtonSize,
                    width: IconButtonSize,
                    height: IconButtonSize,
                    backgroundColor:
                      selectedModelGroup === "quality"
                        ? theme.palette.primary.main
                        : theme.palette.action.hover,
                    color:
                      selectedModelGroup === "quality"
                        ? theme.palette.primary.contrastText
                        : theme.palette.text.secondary,
                    borderRadius: theme.spacing(1),
                    transition: "all 0.2s ease-in-out",
                    "&:hover": {
                      backgroundColor:
                        selectedModelGroup === "quality"
                          ? getFilledShade(theme.palette.primary)
                          : theme.palette.action.selected,
                      transform: "scale(1.05)",
                    },
                  }}
                >
                  <PsychologyIcon fontSize={isMobile ? "medium" : "small"} />
                </IconButton>
              </Tooltip>
            </Stack>
          </Box>
        </Stack>
      </Box>
    );
  }
);

ChatInput.displayName = "ChatInput";

export default ChatInput;
