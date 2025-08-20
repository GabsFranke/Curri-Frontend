"use client";

import React, { useState } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import SendIcon from "@mui/icons-material/Send";
import StopCircleOutlinedIcon from "@mui/icons-material/StopCircleOutlined";
import Select, { SelectChangeEvent } from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Tooltip from "@mui/material/Tooltip";
import FlashOnIcon from "@mui/icons-material/FlashOn";
import PsychologyIcon from "@mui/icons-material/Psychology";
import Stack from "@mui/material/Stack";
import { useTheme } from "@mui/material/styles";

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

const ChatInput: React.FC<ChatInputProps> = React.memo(({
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
  const [inputText, setInputText] = useState("");

  const handleSend = () => {
    if (inputText.trim() === "" || isSending || disabled) return;
    onSendMessage(inputText);
    setInputText("");
  };

  const handleKeyPress = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  return (
    <Box
      sx={{
        p: 1.5,
        borderTop: `1px solid ${theme.palette.divider}`,
        backgroundColor: theme.palette.background.default,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "flex-end", mb: 1.5 }}>
        <TextField
          fullWidth
          variant="outlined"
          size="small"
          placeholder={disabled ? "Select or start a new chat." : placeholder}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyPress={handleKeyPress}
          disabled={isSending || disabled}
          multiline
          minRows={1}
          maxRows={5}
          sx={{
            mr: 1,
            flexGrow: 1,
            "& .MuiOutlinedInput-root": {
              borderRadius: "20px",
              backgroundColor: theme.palette.background.paper,
            },
          }}
        />
        {isSending ? (
          <Tooltip title="Stop generating">
            <IconButton
              color="secondary"
              onClick={onStopSending}
              sx={{
                width: 40,
                height: 40,
              }}
            >
              <StopCircleOutlinedIcon />
            </IconButton>
          </Tooltip>
        ) : (
          <Tooltip
            title={disabled || inputText.trim() === "" ? "" : "Send message"}
          >
            <span>
              <IconButton
                color="primary"
                onClick={handleSend}
                disabled={isSending || inputText.trim() === "" || disabled}
                sx={{
                  bgcolor: theme.palette.primary.main,
                  color: theme.palette.primary.contrastText,
                  "&:hover": {
                    bgcolor: theme.palette.primary.dark,
                  },
                  width: 40,
                  height: 40,
                }}
              >
                <SendIcon />
              </IconButton>
            </span>
          </Tooltip>
        )}
      </Box>

      <Stack direction="row" spacing={1.5} alignItems="center">
        <FormControl fullWidth size="small" disabled={disabled || isSending}>
          <InputLabel id="agent-select-label-chatinput">Agent</InputLabel>
          <Select
            labelId="agent-select-label-chatinput"
            value={selectedAgentId}
            label="Agent"
            onChange={(e: SelectChangeEvent<string>) =>
              onAgentChange(e.target.value)
            }
            sx={{
              borderRadius: "16px",
              backgroundColor: theme.palette.background.paper,
            }}
          >
            {agentOptions.map((agent) => (
              <MenuItem key={agent.id} value={agent.id}>
                {agent.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Tooltip title="Fast Model (Quick & General)">
          <span>
            <IconButton
              onClick={() => onModelGroupChange("fast")}
              color={selectedModelGroup === "fast" ? "primary" : "default"}
              disabled={disabled || isSending}
              size="medium"
              sx={{
                border: `1px solid ${
                  selectedModelGroup === "fast"
                    ? theme.palette.primary.main
                    : theme.palette.divider
                }`,
                borderRadius: "12px",
                p: 0.8,
              }}
            >
              <FlashOnIcon />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="Quality Model (Slower & Advanced)">
          <span>
            <IconButton
              onClick={() => onModelGroupChange("quality")}
              color={selectedModelGroup === "quality" ? "secondary" : "default"}
              disabled={disabled || isSending}
              size="medium"
              sx={{
                border: `1px solid ${
                  selectedModelGroup === "quality"
                    ? theme.palette.secondary.main
                    : theme.palette.divider
                }`,
                borderRadius: "12px",
                p: 0.8,
              }}
            >
              <PsychologyIcon />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
    </Box>
  );
});

ChatInput.displayName = 'ChatInput';

export default ChatInput;

