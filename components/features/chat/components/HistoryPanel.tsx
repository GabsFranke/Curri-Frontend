"use client";

import React from "react";
import {
  Box,
  Button,
  List,
  ListItemButton,
  ListItemText,
  Typography,
  CircularProgress,
  Drawer,
  IconButton,
  TextField,
  InputAdornment,
} from "@mui/material";
import AddCommentIcon from "@mui/icons-material/AddComment";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { useTheme } from "@mui/material/styles";
import { SessionSummary } from "@/store/chatSessionStore";

interface HistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: SessionSummary[];
  activeSessionId: string | null;
  isLoadingSessions: boolean;
  sessionError: string | null;
  onSelectSession: (sessionId: string) => void;
  onNewChat: () => Promise<void>;
  onRetryFetchSessions?: () => void;
}

const HistoryPanel: React.FC<HistoryPanelProps> = ({
  isOpen,
  onClose,
  sessions,
  activeSessionId,
  isLoadingSessions,
  sessionError,
  onSelectSession,
  onNewChat,
  onRetryFetchSessions,
}) => {
  const theme = useTheme();
  const [searchTerm, setSearchTerm] = React.useState("");

  const handleInternalSelectSession = (sessionId: string) => {
    onSelectSession(sessionId);
    onClose();
  };

  const handleNewChatClick = async () => {
    await onNewChat();
    onClose();
  };

  const filteredSessions = sessions.filter(
    (session) =>
      session.titlePreview?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      `Session ${session.id.substring(0, 6)}`
        .toLowerCase()
        .includes(searchTerm.toLowerCase())
  );

  const drawerWidth = 320;

  return (
    <Drawer
      anchor="right"
      open={isOpen}
      onClose={onClose}
      variant="temporary"
      ModalProps={{
        keepMounted: true,
      }}
      PaperProps={{
        sx: {
          width: drawerWidth,
          boxSizing: "border-box",
          backgroundColor: theme.palette.background.default,
        },
      }}
    >
      <Box
        sx={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Box
          sx={{
            p: 1.5,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: `1px solid ${theme.palette.divider}`,
            backgroundColor: theme.palette.background.paper,
          }}
        >
          <Typography variant="h6" component="div" sx={{ fontWeight: 500 }}>
            Chat History
          </Typography>
          <IconButton onClick={onClose} aria-label="close history panel">
            <CloseIcon />
          </IconButton>
        </Box>

        <Box
          sx={{ p: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}
        >
          <TextField
            fullWidth
            variant="outlined"
            size="small"
            placeholder="Search history..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
              sx: {
                borderRadius: "20px",
                backgroundColor: theme.palette.background.paper,
              },
            }}
          />
        </Box>

        {isLoadingSessions && sessions.length === 0 && (
          <Box
            display="flex"
            justifyContent="center"
            alignItems="center"
            p={2}
            flexGrow={1}
          >
            <CircularProgress size={24} sx={{ mr: 1 }} />
            <Typography variant="body2">Loading sessions...</Typography>
          </Box>
        )}

        {sessionError && (
          <Box p={2} color="error.main" flexGrow={1} textAlign="center">
            <Typography variant="body2">Error: {sessionError}</Typography>
            {onRetryFetchSessions && (
              <Button
                onClick={onRetryFetchSessions}
                size="small"
                sx={{ mt: 1 }}
              >
                Try Again
              </Button>
            )}
          </Box>
        )}

        {!isLoadingSessions &&
          !sessionError &&
          filteredSessions.length === 0 && (
            <Box
              p={2}
              textAlign="center"
              flexGrow={1}
              display="flex"
              flexDirection="column"
              justifyContent="center"
            >
              <Typography variant="body2" color="text.secondary">
                {searchTerm
                  ? "No matching sessions found."
                  : "No chat sessions yet."}
              </Typography>
            </Box>
          )}

        {!isLoadingSessions && !sessionError && filteredSessions.length > 0 && (
          <List
            dense
            sx={{
              overflowY: "auto",
              flexGrow: 1,
              p: 1,
            }}
          >
            {filteredSessions.map((session: SessionSummary) => (
              <ListItemButton
                key={session.id}
                selected={activeSessionId === session.id}
                onClick={() => handleInternalSelectSession(session.id)}
                sx={{ borderRadius: theme.shape.borderRadius, mb: 0.5 }}
              >
                <ListItemText
                  primary={
                    session.titlePreview ||
                    `Chat ${session.id.substring(0, 8)}...`
                  }
                  secondary={`Last activity: ${new Date(
                    session.lastActivity
                  ).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`}
                  primaryTypographyProps={{
                    noWrap: true,
                    sx: {
                      fontWeight:
                        activeSessionId === session.id ? "bold" : "normal",
                    },
                  }}
                  secondaryTypographyProps={{
                    noWrap: true,
                    fontSize: "0.75rem",
                  }}
                />
              </ListItemButton>
            ))}
          </List>
        )}

        <Box
          sx={{
            p: 1.5,
            borderTop: `1px solid ${theme.palette.divider}`,
            backgroundColor: theme.palette.background.paper,
          }}
        >
          <Button
            fullWidth
            variant="contained"
            color="primary"
            startIcon={<AddCommentIcon />}
            onClick={handleNewChatClick}
            disabled={isLoadingSessions}
          >
            New Chat
          </Button>
        </Box>
      </Box>
    </Drawer>
  );
};

export default HistoryPanel;
