"use client";

import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";

/** A save the server rejected, shown where it happened, with the server's message. */
export default function InlineError({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  const t = useTranslations("app.profile.inline");
  return (
    <Box
      role="alert"
      sx={(theme) => ({
        display: "flex",
        alignItems: "flex-start",
        gap: 1,
        px: 1.25,
        py: 0.75,
        borderRadius: `${theme.tokens.radius.sm}px`,
        border: 1,
        borderColor: theme.palette.error.line,
        bgcolor: theme.palette.error.soft,
        color: theme.palette.error.text,
        typography: "body2",
      })}
    >
      <Box sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{message}</Box>
      <IconButton size="small" aria-label={t("dismiss")} onClick={onDismiss} sx={{ color: "inherit", p: 0.25 }}>
        <CloseIcon fontSize="inherit" />
      </IconButton>
    </Box>
  );
}
