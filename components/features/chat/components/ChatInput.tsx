"use client";

import React, { useState } from "react";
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

  agentOptions: AgentOption[];
  selectedAgentId: string;
  onAgentChange: (agentId: string) => void;

  selectedModelGroup: "fast" | "quality";
  onModelGroupChange: (group: "fast" | "quality") => void;
}

const IconButtonSize = 34;

const ChatInput: React.FC<ChatInputProps> = React.memo(
  ({
    onSendMessage,
    onStopSending,
    isSending,
    disabled = false,
    placeholder = "Type your message...",
    agentOptions,
    selectedAgentId,
    onAgentChange,
    selectedModelGroup,
    onModelGroupChange,
  }) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("md"));
    const [inputText, setInputText] = useState("");

    const handleSend = () => {
      if (inputText.trim() === "" || isSending || disabled) return;
      onSendMessage(inputText);
      setInputText("");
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
              title={disabled || inputText.trim() === "" ? "" : "Send message"}
            >
              <IconButton
                color="primary"
                onClick={handleSend}
                disabled={isSending || inputText.trim() === "" || disabled}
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
