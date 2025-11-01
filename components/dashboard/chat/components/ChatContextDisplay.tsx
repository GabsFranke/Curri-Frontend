"use client";

import React, { memo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Chip from "@mui/material/Chip";
import Collapse from "@mui/material/Collapse";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { useTheme } from "@mui/material/styles";
import { ChatContextItem, useChatContextStore } from "@/store/chatContextStore";

const DESCRIPTION_TRUNCATION_LENGTH = 150;

interface ChatContextDisplayProps {
  pendingContext: ChatContextItem[];
}

const ChatContextDisplay = memo<ChatContextDisplayProps>(
  ({ pendingContext }) => {
    const theme = useTheme();
    const [expanded, setExpanded] = useState(false);
    const removeFromContext = useChatContextStore(
      (state) => state.removeFromContext
    );
    const clearPendingContext = useChatContextStore(
      (state) => state.clearPendingContext
    );

    // Don't render if no context is available
    if (pendingContext.length === 0) {
      return null;
    }

    // Build compact summary text from all context items
    const summary = pendingContext.map((item) => item.label).join(" • ");

    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          borderRadius: 1,
          overflow: "hidden",
        }}
      >
        {/* Compact header - always visible */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            px: 1,
            py: 0.5,
            minHeight: "32px",
          }}
        >
          <Tooltip title="Pending context - will be sent with your next message">
            <InfoOutlinedIcon
              sx={{
                fontSize: "16px",
                color: theme.palette.warning.main,
                flexShrink: 0,
              }}
            />
          </Tooltip>

          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              color: theme.palette.text.primary,
              flexShrink: 0,
              fontSize: "0.7rem",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
            }}
          >
            Context:
          </Typography>

          <Typography
            variant="body2"
            sx={{
              flexGrow: 1,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              fontSize: "0.8rem",
              color: theme.palette.text.secondary,
              minWidth: 0,
            }}
          >
            {summary}
          </Typography>

          <Tooltip title={expanded ? "Show less" : "Show more"}>
            <IconButton
              size="small"
              onClick={() => setExpanded(!expanded)}
              sx={{
                p: 0.25,
                flexShrink: 0,
              }}
            >
              {expanded ? (
                <ExpandLessIcon sx={{ fontSize: "18px" }} />
              ) : (
                <ExpandMoreIcon sx={{ fontSize: "18px" }} />
              )}
            </IconButton>
          </Tooltip>

          <Tooltip title="Clear all context">
            <IconButton
              size="small"
              onClick={clearPendingContext}
              sx={{
                p: 0.25,
                flexShrink: 0,
                color: theme.palette.text.secondary,
                "&:hover": {
                  color: theme.palette.error.main,
                },
              }}
            >
              <CloseIcon sx={{ fontSize: "18px" }} />
            </IconButton>
          </Tooltip>
        </Box>

        {/* Expanded details */}
        <Collapse in={expanded}>
          <Box
            sx={{
              px: 1.5,
              py: 1,
              borderTop: `1px solid ${theme.palette.divider}`,
              backgroundColor: theme.palette.background.paper,
            }}
          >
            {pendingContext.map((item) => (
              <Box
                key={item.id}
                sx={{
                  mb: 1,
                  pb: 1,
                  borderBottom:
                    pendingContext.indexOf(item) < pendingContext.length - 1
                      ? `1px solid ${theme.palette.divider}`
                      : "none",
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    mb: 0.5,
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Chip
                      label={item.type}
                      size="small"
                      sx={{ height: 18, fontSize: "0.65rem" }}
                    />
                    <Typography
                      variant="caption"
                      sx={{ fontWeight: 600, fontSize: "0.75rem" }}
                    >
                      {item.label}
                    </Typography>
                  </Box>
                  <Tooltip title="Remove from context">
                    <IconButton
                      size="small"
                      onClick={() => removeFromContext(item.id)}
                      sx={{
                        p: 0.25,
                        color: theme.palette.text.secondary,
                        "&:hover": {
                          color: theme.palette.error.main,
                        },
                      }}
                    >
                      <CloseIcon sx={{ fontSize: "14px" }} />
                    </IconButton>
                  </Tooltip>
                </Box>

                {/* Display context data based on type */}
                {item.type === "cv" && (
                  <>
                    {item.data.cvName && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.25 }}
                      >
                        <strong>CV:</strong> {item.data.cvName as string}
                      </Typography>
                    )}
                    {item.data.jobTitle && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.25 }}
                      >
                        <strong>Job Title:</strong>{" "}
                        {item.data.jobTitle as string}
                      </Typography>
                    )}
                    {item.data.companyName && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.25 }}
                      >
                        <strong>Company:</strong>{" "}
                        {item.data.companyName as string}
                      </Typography>
                    )}
                    {item.data.jobDescription && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.25 }}
                      >
                        <strong>Description:</strong>{" "}
                        {(item.data.jobDescription as string).length >
                        DESCRIPTION_TRUNCATION_LENGTH
                          ? `${(item.data.jobDescription as string).substring(
                              0,
                              DESCRIPTION_TRUNCATION_LENGTH
                            )}...`
                          : (item.data.jobDescription as string)}
                      </Typography>
                    )}
                  </>
                )}

                {item.type === "job" && (
                  <>
                    {item.data.jobTitle && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.25 }}
                      >
                        <strong>Job Title:</strong>{" "}
                        {item.data.jobTitle as string}
                      </Typography>
                    )}
                    {item.data.companyName && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.25 }}
                      >
                        <strong>Company:</strong>{" "}
                        {item.data.companyName as string}
                      </Typography>
                    )}
                    {item.data.jobDescription && (
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{ mb: 0.25 }}
                      >
                        <strong>Description:</strong>{" "}
                        {(item.data.jobDescription as string).length >
                        DESCRIPTION_TRUNCATION_LENGTH
                          ? `${(item.data.jobDescription as string).substring(
                              0,
                              DESCRIPTION_TRUNCATION_LENGTH
                            )}...`
                          : (item.data.jobDescription as string)}
                      </Typography>
                    )}
                    {item.data.jobPostUrl && (
                      <Typography
                        variant="caption"
                        component="a"
                        href={item.data.jobPostUrl as string}
                        target="_blank"
                        rel="noopener noreferrer"
                        sx={{
                          display: "block",
                          color: theme.palette.primary.main,
                          textDecoration: "none",
                          "&:hover": {
                            textDecoration: "underline",
                          },
                        }}
                      >
                        View Job Post →
                      </Typography>
                    )}
                  </>
                )}
              </Box>
            ))}
          </Box>
        </Collapse>
      </Box>
    );
  }
);

ChatContextDisplay.displayName = "ChatContextDisplay";

export default ChatContextDisplay;
