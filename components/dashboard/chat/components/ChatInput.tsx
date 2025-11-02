"use client";

import React, { useState, useRef, useEffect } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import StopCircleOutlinedIcon from "@mui/icons-material/StopCircleOutlined";
import Select, { SelectChangeEvent } from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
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

interface AgentOption {
  id: string;
  name: string;
}

interface ChatInputProps {
  onSendMessage: (messageText: string) => void;
  onStopSending: () => void;
  isSending: boolean;
  disabled?: boolean;
  placeholder?: string;
  onSendFile: (file: File, messageText: string) => void;
  onError?: (message: string) => void; // Callback for validation errors

  agentOptions: AgentOption[];
  selectedAgentId: string;
  onAgentChange: (agentId: string) => void;

  selectedModelGroup: "fast" | "quality";
  onModelGroupChange: (group: "fast" | "quality") => void;

  // Model selection props
  selectedFastModelId?: string;
  selectedQualityModelId?: string;
  onFastModelChange: (modelId: string) => void;
  onQualityModelChange: (modelId: string) => void;
}

const IconButtonSize = 34;

const ChatInput: React.FC<ChatInputProps> = React.memo(
  ({
    onSendMessage,
    onStopSending,
    isSending,
    disabled = false,
    placeholder = "Type your message...",
    onSendFile,
    onError,
    agentOptions,
    selectedAgentId,
    onAgentChange,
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

    // Determine if file attachment is allowed
    const isProfileImporter = selectedAgentId === "profile-importer";
    const allowFileAttachment = isProfileImporter || modelSupportsMedia;

    // Get available models for current mode
    const { getFastModels, getQualityModels } = useModelConfig();
    const availableModels =
      selectedModelGroup === "fast" ? getFastModels() : getQualityModels();

    // Validate file type and size
    const validateFile = (file: File): string | null => {
      const maxSize = 5 * 1024 * 1024; // 5MB

      // For profile-importer, only allow PDFs
      if (isProfileImporter) {
        if (file.type !== "application/pdf") {
          return "Profile importer only accepts PDF files.";
        }
      } else {
        // For other agents with media support, allow images and PDFs
        const allowedTypes = [
          "application/pdf",
          "image/png",
          "image/jpeg",
          "image/jpg",
          "image/gif",
          "image/webp",
        ];
        if (!allowedTypes.includes(file.type)) {
          return "Only PDF and image files (PNG, JPEG, GIF, WEBP) are allowed.";
        }
      }

      if (file.size > maxSize) {
        return "File size exceeds 5MB limit.";
      }

      return null;
    };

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
          accept={
            isProfileImporter
              ? ".pdf"
              : ".pdf,image/png,image/jpeg,image/jpg,image/gif,image/webp"
          }
          ref={fileInputRef}
          onChange={handleFileChange}
          style={{ display: "none" }}
        />

        {/* Context Chips - Shows pending context above input */}
        <ChatContextChips />

        {/* Main input area */}
        <Box
          ref={textFieldRef}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            position: "relative",
          }}
        >
          <Box
            sx={{
              flexGrow: 1,
              position: "relative",
            }}
          >
            <TextField
              fullWidth
              variant="outlined"
              size="small"
              placeholder={
                disabled ? "Select or start a new chat." : placeholder
              }
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              disabled={isSending || disabled}
              multiline
              minRows={1}
              maxRows={5}
              sx={{
                m: 0,
                "& .MuiOutlinedInput-root": {
                  borderRadius: "12px",
                  backgroundColor: isDragging
                    ? theme.palette.primary.main + "15"
                    : theme.palette.background.paper,
                  fontSize: "14px",
                  transition: "all 0.2s ease-in-out",
                  border: isDragging
                    ? `2px dashed ${theme.palette.primary.main}`
                    : undefined,
                  paddingTop: selectedFile ? "40px" : undefined, // Add padding when file is attached
                  position: "relative",
                  "&:hover": {
                    backgroundColor: isDragging
                      ? theme.palette.primary.main + "15"
                      : theme.palette.action.hover,
                  },
                  "&.Mui-focused": {
                    backgroundColor: theme.palette.background.paper,
                    boxShadow: `0 0 0 2px ${theme.palette.primary.main}20`,
                  },
                },
              }}
            />

            {/* Drag overlay */}
            {isDragging && (
              <Box
                sx={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.palette.primary.main + "20",
                  borderRadius: "12px",
                  border: `2px dashed ${theme.palette.primary.main}`,
                  zIndex: 2,
                  pointerEvents: "none",
                }}
              >
                <Typography
                  variant="body2"
                  sx={{
                    color: theme.palette.primary.main,
                    fontWeight: 600,
                  }}
                >
                  Drop file here
                </Typography>
              </Box>
            )}

            {/* File attachment indicator - inside the TextField */}
            {selectedFile && (
              <Chip
                icon={getFileIcon() || undefined}
                label={selectedFile.name}
                onDelete={() => setSelectedFile(null)}
                deleteIcon={<CloseIcon />}
                size="small"
                sx={{
                  position: "absolute",
                  top: 8,
                  left: 14,
                  maxWidth: "calc(100% - 28px)",
                  backgroundColor: theme.palette.primary.main + "20",
                  border: `1px solid ${theme.palette.primary.main}`,
                  zIndex: 1,
                  "& .MuiChip-label": {
                    maxWidth: "200px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  },
                }}
              />
            )}
          </Box>

          {allowFileAttachment && (
            <Tooltip
              title={
                !modelSupportsMedia && !isProfileImporter
                  ? "Current model doesn't support file attachments"
                  : selectedFile
                  ? "Remove file"
                  : isProfileImporter
                  ? "Attach PDF"
                  : "Attach image or PDF"
              }
            >
              <Badge
                color="primary"
                variant="dot"
                invisible={!selectedFile}
                sx={{
                  "& .MuiBadge-badge": {
                    top: 2,
                    right: 2,
                    height: 8,
                    width: 8,
                    borderRadius: "50%",
                    border: `2px solid ${theme.palette.background.paper}`,
                  },
                }}
              >
                <IconButton
                  onClick={handleAttachClick}
                  disabled={isSending || disabled}
                  sx={{
                    width: IconButtonSize,
                    height: IconButtonSize,
                    minWidth: IconButtonSize,
                    bgcolor: selectedFile
                      ? theme.palette.primary.main + "20"
                      : theme.palette.action.selected,
                    borderRadius: theme.spacing(1),
                    color: selectedFile
                      ? theme.palette.primary.main
                      : theme.palette.text.secondary,
                    border: selectedFile
                      ? `1px solid ${theme.palette.primary.main}`
                      : "none",
                    "&:hover": {
                      bgcolor: selectedFile
                        ? theme.palette.primary.main + "30"
                        : theme.palette.action.hover,
                      transform: "scale(1.05)",
                    },
                    "&:disabled": {
                      bgcolor: theme.palette.action.disabledBackground,
                      color: theme.palette.action.disabled,
                    },
                    transition: "all 0.2s ease-in-out",
                  }}
                >
                  <AttachFileIcon data-testid="attach-file-icon" />
                </IconButton>
              </Badge>
            </Tooltip>
          )}

          {isSending ? (
            <Tooltip title="Stop generating">
              <IconButton
                color="secondary"
                onClick={onStopSending}
                sx={{
                  width: IconButtonSize,
                  height: IconButtonSize,
                  minWidth: IconButtonSize,
                  backgroundColor: theme.palette.error.main,
                  color: theme.palette.error.contrastText,
                  "&:hover": {
                    backgroundColor: theme.palette.error.dark,
                  },
                  transition: "all 0.2s ease-in-out",
                }}
              >
                <StopCircleOutlinedIcon />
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
              <IconButton
                color="primary"
                onClick={handleSend}
                disabled={
                  isSending ||
                  disabled ||
                  (inputText.trim() === "" && !selectedFile)
                }
                sx={{
                  width: IconButtonSize,
                  height: IconButtonSize,
                  minWidth: IconButtonSize,
                  bgcolor: theme.palette.primary.main,
                  borderRadius: theme.spacing(1),
                  color: theme.palette.primary.contrastText,
                  "&:hover": {
                    bgcolor: theme.palette.primary.dark,
                    transform: "scale(1.05)",
                  },
                  "&:disabled": {
                    bgcolor: theme.palette.action.disabledBackground,
                    color: theme.palette.action.disabled,
                  },
                  transition: "all 0.2s ease-in-out",
                }}
              >
                <ArrowUpwardIcon />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        {/* Controls area */}
        <Stack direction="row" alignItems="center">
          {/* Agent selection */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              flex: 1,
            }}
          >
            <FormControl
              size="small"
              disabled={disabled || isSending}
              sx={{
                p: 0,
                m: 0,
              }}
            >
              <Select
                value={selectedAgentId}
                onChange={(e: SelectChangeEvent<string>) =>
                  onAgentChange(e.target.value)
                }
                displayEmpty
                renderValue={(value) => {
                  const agent = agentOptions.find((a) => a.id === value);
                  return (
                    <Chip
                      label={agent?.name || "Select Agent"}
                      size="small"
                      variant="outlined"
                      sx={{
                        height: 24,
                        fontSize: "0.75rem",
                        borderColor: "transparent",
                        borderRadius: theme.spacing(0.5),
                        backgroundColor: theme.palette.action.selected,
                        "&:hover": {
                          borderColor: theme.palette.primary.dark,
                        },
                      }}
                    />
                  );
                }}
                sx={{
                  borderRadius: "8px",
                  backgroundColor: "transparent",
                  border: "1px solid transparent",
                  "& .MuiOutlinedInput-notchedOutline": {
                    border: "none",
                  },
                  "& .MuiSelect-select": {
                    p: 0,
                    ml: 0.5,
                  },
                  "& .MuiSelect-icon": {
                    fontSize: "1.25rem",
                    transition: "all 0.2s ease",
                    opacity: 0.7,
                  },
                  "&:hover .MuiSelect-icon": {
                    transform: "scale(1.2) rotate(180deg)",
                    opacity: 1,
                    filter: `drop-shadow(0 0 2px ${theme.palette.primary.main}80)`,
                  },
                }}
              >
                {agentOptions.map((agent) => (
                  <MenuItem key={agent.id} value={agent.id}>
                    {agent.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Model selection */}
            <FormControl
              size="small"
              disabled={disabled || isSending}
              sx={{ p: 0, m: 0 }}
            >
              <Select
                value={activeModelId || ""}
                onChange={(e: SelectChangeEvent<string>) => {
                  const modelId = e.target.value;
                  if (selectedModelGroup === "fast") {
                    onFastModelChange(modelId);
                  } else {
                    onQualityModelChange(modelId);
                  }
                }}
                renderValue={(value) => {
                  const model = getModelById(value);
                  return (
                    <Chip
                      label={model?.name || "Select Model"}
                      size="small"
                      variant="outlined"
                      sx={{
                        height: 24,
                        fontSize: "0.75rem",
                        borderColor: "transparent",
                        borderRadius: theme.spacing(0.5),
                        backgroundColor: theme.palette.action.selected,
                        "&:hover": {
                          borderColor: theme.palette.primary.dark,
                        },
                      }}
                    />
                  );
                }}
                sx={{
                  borderRadius: "8px",
                  backgroundColor: "transparent",
                  border: "1px solid transparent",
                  "& .MuiOutlinedInput-notchedOutline": {
                    border: "none",
                  },
                  "& .MuiSelect-select": {
                    p: 0,
                    ml: 0.5,
                  },
                  "& .MuiSelect-icon": {
                    fontSize: "1.25rem",
                    transition: "all 0.2s ease",
                    opacity: 0.7,
                  },
                  "&:hover .MuiSelect-icon": {
                    transform: "scale(1.2) rotate(180deg)",
                    opacity: 1,
                    filter: `drop-shadow(0 0 2px ${theme.palette.primary.main}80)`,
                  },
                }}
              >
                {availableModels.map((model) => (
                  <MenuItem key={model.id} value={model.id}>
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        width: "100%",
                      }}
                    >
                      <Typography variant="body2" sx={{ flex: 1 }}>
                        {model.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {model.providerName}
                      </Typography>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          {/* Model group selection */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              justifyContent: isMobile ? "center" : "flex-end",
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
                          ? theme.palette.primary.dark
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
                        ? theme.palette.secondary.contrastText
                        : theme.palette.text.secondary,
                    borderRadius: theme.spacing(1),
                    transition: "all 0.2s ease-in-out",
                    "&:hover": {
                      backgroundColor:
                        selectedModelGroup === "quality"
                          ? theme.palette.secondary.dark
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
