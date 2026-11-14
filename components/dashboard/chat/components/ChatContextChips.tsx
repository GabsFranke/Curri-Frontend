"use client";

import React, { useId, useState } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useChatContextStore } from "@/store/chatContextStore";
import ChatContextDetails from "./ChatContextDetails";

const DESCRIPTION_TRUNCATION_LENGTH = 100;

/**
 * The items the next message carries, as chips above the input: the type in
 * the accent, the name, and × to take it out. Details opens each item's
 * fields (its job, description and posting).
 */
const ChatContextChips: React.FC = () => {
  const t = useTranslations("chat");
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const items = useChatContextStore((state) => state.items);
  const removeFromContext = useChatContextStore((state) => state.removeFromContext);

  if (items.length === 0) return null;

  return (
    <Box aria-label={t("chips.label")} role="group" sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, minWidth: 0 }}>
        {items.map((item) => (
          <Box
            key={item.id}
            data-testid="chat-context-chip"
            sx={(theme) => ({
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              height: 26,
              pl: 1.125,
              pr: 0.375,
              minWidth: 0,
              maxWidth: "100%",
              borderRadius: `${theme.tokens.radius.pill}px`,
              border: 1,
              borderColor: "primary.line",
              bgcolor: "primary.soft",
              color: "text.primary",
            })}
          >
            <Typography variant="caption" component="em" sx={{ fontStyle: "normal", fontWeight: 400, color: "primary.text", flexShrink: 0 }}>
              {t(`context.type.${item.type}`)}
            </Typography>
            <Typography variant="caption" component="b" noWrap sx={{ fontWeight: 500, minWidth: 0, maxWidth: 180 }}>
              {item.label}
            </Typography>
            <IconButton
              size="small"
              aria-label={t("chips.remove", { label: item.label })}
              onClick={() => removeFromContext(item.id)}
              sx={{ width: 20, height: 20, color: "text.secondary", "&:hover": { color: "text.primary" } }}
            >
              <CloseIcon fontSize="inherit" />
            </IconButton>
          </Box>
        ))}
        <Tooltip title={expanded ? t("chips.hideDetails") : t("chips.showDetails")}>
          <IconButton
            size="small"
            aria-label={expanded ? t("chips.hideContextDetails") : t("chips.showContextDetails")}
            aria-expanded={expanded}
            aria-controls={expanded ? detailsId : undefined}
            onClick={() => setExpanded(!expanded)}
            sx={(theme) => ({ width: 26, height: 26, color: "text.secondary", "& svg": { transform: expanded ? "rotate(180deg)" : "none", transition: `transform ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}` } })}
          >
            <ExpandMoreIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      <Collapse in={expanded} unmountOnExit>
        <Box
          id={detailsId}
          sx={(theme) => ({
            display: "flex",
            flexDirection: "column",
            gap: 1.25,
            px: 1.5,
            py: 1.25,
            maxHeight: 300,
            overflowY: "auto",
            border: 1,
            borderColor: "divider",
            borderRadius: `${theme.tokens.radius.md}px`,
            bgcolor: "background.paper",
          })}
        >
          {items.map((item) => (
            <Box key={item.id}>
              <Typography variant="caption" component="div" sx={{ color: "primary.text", mb: 0.25 }}>
                {t(`context.type.${item.type}`)}: {item.label}
              </Typography>
              <ChatContextDetails item={item} truncationLength={DESCRIPTION_TRUNCATION_LENGTH} />
            </Box>
          ))}
        </Box>
      </Collapse>
    </Box>
  );
};

export default ChatContextChips;
