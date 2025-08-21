"use client";

import React from "react";
import {
  Box,
  Button,
  List,
  ListItemButton,
  ListItemText,
  Typography,
  Drawer,
  IconButton,
  TextField,
  InputAdornment,
} from "@mui/material";
import AddCommentIcon from "@mui/icons-material/AddComment";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { useTheme } from "@mui/material/styles";
import { useSession, SessionData } from "@/hooks/useSession";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { SwrWrapper } from "@/components/ui/SwrWrapper";
import { SessionListSkeleton } from "@/components/ui/SkeletonLoaders";
import { ErrorAlert } from "@/components/ui/ErrorComponents";

interface HistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onNewChat?: () => Promise<void>;
}

const HistoryPanel: React.FC<HistoryPanelProps> = ({
  isOpen,
  onClose,
  onNewChat,
}) => {
  const theme = useTheme();
  const [searchTerm, setSearchTerm] = React.useState("");
  const { focusedSessionId, openSession, isSessionActive } =
    useChatSessionStore();
  const {
    sessions,
    isLoading: isLoadingSessions,
    error: sessionError,
    mutate: revalidateSessions,
  } = useSession();

  const handleSelectSession = (sessionId: string) => {
    openSession(sessionId);
    onClose();
  };

  const handleNewChatClick = async () => {
    if (onNewChat) {
      await onNewChat();
    }
    onClose();
  };

  const filteredSessions = React.useMemo(
    () =>
      sessions.filter(
        (session) =>
          session.titlePreview
            ?.toLowerCase()
            .includes(searchTerm.toLowerCase()) ||
          `Session ${session.id.substring(0, 6)}`
            .toLowerCase()
            .includes(searchTerm.toLowerCase())
      ),
    [sessions, searchTerm]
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
      slotProps={{
        paper: {
          sx: {
            width: drawerWidth,
            boxSizing: "border-box",
            backgroundColor: theme.palette.background.default,
          },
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

        <SwrWrapper
          isLoading={isLoadingSessions}
          error={sessionError}
          data={filteredSessions}
          onRetry={() => revalidateSessions()}
          loadingComponent={
            <Box sx={{ flexGrow: 1, p: 1 }}>
              <SessionListSkeleton count={3} />
            </Box>
          }
          errorComponent={
            <Box sx={{ p: 2, flexGrow: 1 }}>
              <ErrorAlert
                error={sessionError!}
                onRetry={() => revalidateSessions()}
                showRetry={true}
              />
            </Box>
          }
          emptyComponent={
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
          }
        >
          <List
            dense
            sx={{
              overflowY: "auto",
              flexGrow: 1,
              p: 1,
            }}
          >
            {filteredSessions.map((session: SessionData) => {
              const isActive = isSessionActive(session.id);
              const isFocused = focusedSessionId === session.id;

              return (
                <ListItemButton
                  key={session.id}
                  selected={isActive}
                  onClick={() => handleSelectSession(session.id)}
                  sx={{
                    borderRadius: theme.shape.borderRadius,
                    mb: 0.5,
                    ...(isFocused && {
                      backgroundColor: theme.palette.action.selected,
                    }),
                  }}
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
                        fontWeight: isFocused ? "bold" : "normal",
                      },
                    }}
                    secondaryTypographyProps={{
                      noWrap: true,
                      fontSize: "0.75rem",
                    }}
                  />
                </ListItemButton>
              );
            })}
          </List>
        </SwrWrapper>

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
