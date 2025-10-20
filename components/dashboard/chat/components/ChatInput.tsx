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
import Popper from "@mui/material/Popper";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { useModelConfig } from "@/hooks/useModelConfig";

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
    const [isAttachTooltipOpen, setIsAttachTooltipOpen] = useState(false);
    const attachButtonRef = useRef<HTMLButtonElement>(null);

    // Get model configuration
    const { getModelById, getFastModels, getQualityModels } = useModelConfig();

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

    // Get available models for current mode
    const availableModels =
      selectedModelGroup === "fast" ? getFastModels() : getQualityModels();

    const isProfileImporterActive = selectedAgentId === "profile-importer";

    const handleAttachClick = () => {
      if (selectedFile) {
        setSelectedFile(null);
      } else {
        fileInputRef.current?.click();
      }
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      // Validate file type
      if (file.type !== "application/pdf") {
        alert("Only PDF files are allowed.");
        return;
      }

      // Validate file size (2MB limit)
      if (file.size > 2 * 1024 * 1024) {
        alert("File size exceeds 2MB limit.");
        return;
      }

      setSelectedFile(file);

      // Reset the file input value to allow selecting the same file again
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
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
          accept=".pdf"
          ref={fileInputRef}
          onChange={handleFileChange}
          style={{ display: "none" }}
        />

        {/* Main input area */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
          }}
        >
          <TextField
            fullWidth
            variant="outlined"
            size="small"
            placeholder={disabled ? "Select or start a new chat." : placeholder}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending || disabled}
            multiline
            minRows={1}
            maxRows={5}
            sx={{
              m: 0,
              flexGrow: 1,
              "& .MuiOutlinedInput-root": {
                borderRadius: "12px",
                backgroundColor: theme.palette.background.paper,
                fontSize: "14px", // Prevent zoom on iOS
                transition: "all 0.2s ease-in-out",
                "&:hover": {
                  backgroundColor: theme.palette.action.hover,
                },
                "&.Mui-focused": {
                  backgroundColor: theme.palette.background.paper,
                  boxShadow: `0 0 0 2px ${theme.palette.primary.main}20`,
                },
              },
            }}
          />
          {isProfileImporterActive && (
            <ClickAwayListener
              onClickAway={() => setIsAttachTooltipOpen(false)}
            >
              <Box sx={{ position: "relative", display: "inline-flex" }}>
                <Tooltip title={selectedFile ? "Detach PDF" : "Attach PDF"}>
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
                      ref={attachButtonRef}
                      onClick={handleAttachClick}
                      onMouseEnter={() =>
                        selectedFile && setIsAttachTooltipOpen(true)
                      }
                      onMouseLeave={() => setIsAttachTooltipOpen(false)}
                      onFocus={(e) => {
                        // Only open if focused via keyboard (not click)
                        if (e.relatedTarget === null && selectedFile) {
                          setIsAttachTooltipOpen(true);
                        }
                      }}
                      onBlur={() => setIsAttachTooltipOpen(false)}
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
                <Popper
                  open={isAttachTooltipOpen && !!selectedFile}
                  anchorEl={attachButtonRef.current}
                  placement="top"
                  sx={{ zIndex: theme.zIndex.tooltip, overflow: "hidden" }}
                  modifiers={[
                    {
                      name: "offset",
                      options: {
                        offset: [-40, 10],
                      },
                    },
                  ]}
                >
                  <Paper elevation={3} sx={{ p: 1, maxWidth: 200 }}>
                    <Typography
                      variant="caption"
                      sx={{
                        display: "block",
                        maxWidth: "180px", // Adjust as needed
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {selectedFile?.name}
                    </Typography>
                  </Paper>
                </Popper>
              </Box>
            </ClickAwayListener>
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
                    filter: "drop-shadow(0 0 2px rgba(25, 118, 210, 0.5))",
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
                    filter: "drop-shadow(0 0 2px rgba(25, 118, 210, 0.5))",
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

          {/* Model selection */}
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
