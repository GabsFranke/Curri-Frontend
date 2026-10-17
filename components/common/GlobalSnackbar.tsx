"use client";

import React from "react";
import { useUiStore } from "@/store/uiStore";
import Toast, { TOAST_DURATION_MS } from "./Toast";

/**
 * The `showSnackbar` message, in the toast stack's top layer (over dialogs,
 * which send messages too): a new message replaces it with a fresh time.
 */
const GlobalSnackbar = () => {
  const { snackbar, hideSnackbar } = useUiStore();

  if (!snackbar.isOpen) return null;
  return (
    <Toast
      key={snackbar.id}
      layer="top"
      severity={snackbar.severity}
      onClose={hideSnackbar}
      autoHideDuration={TOAST_DURATION_MS}
    >
      {snackbar.message}
    </Toast>
  );
};

export default GlobalSnackbar;
