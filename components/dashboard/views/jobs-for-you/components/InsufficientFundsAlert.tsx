"use client";

import React from "react";
import NextLink from "next/link";
import { Alert, AlertTitle, Button } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import Toast from "@/components/common/Toast";
import { formatCredit, formatCurrency } from "@/lib/formatters";
import { formatEstimatedCost, type InsufficientFundsInfo } from "@/lib/jobs/jobUtils";

export const BILLING_PATH = "/dashboard/billing";

export interface InsufficientFundsAlertProps {
  info: InsufficientFundsInfo;
  /**
   * The required amount and the shortfall come from an estimate: written
   * like one ("about $0.06"). The available balance reads like every balance.
   */
  estimated?: boolean;
  sx?: SxProps<Theme>;
}

/** "Required $0.05, available $0.01, short by $0.04." */
function describeFunds(info: InsufficientFundsInfo, estimated: boolean): string {
  const derived = (cents: number) => (estimated ? formatEstimatedCost(cents) : formatCurrency(cents));
  const parts = [
    info.requiredCents !== null && `Required ${derived(info.requiredCents)}`,
    info.availableCents !== null && `available ${formatCredit(info.availableCents)}`,
    info.shortfallCents !== null && `short by ${derived(info.shortfallCents)}`,
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join(", ")}.` : "Add balance to continue.";
}

const addBalanceButton = (
  <Button component={NextLink} href={BILLING_PATH} color="inherit" size="small">
    Add balance
  </Button>
);

/** Not enough balance (a 402, or an estimate above it): required, available and shortfall amounts with an "Add balance" link. */
export default function InsufficientFundsAlert({ info, estimated = false, sx }: InsufficientFundsAlertProps) {
  return (
    <Alert severity="warning" sx={sx} action={addBalanceButton}>
      <AlertTitle>Insufficient balance</AlertTitle>
      {describeFunds(info, estimated)}
    </Alert>
  );
}

export interface InsufficientFundsToastProps {
  info: InsufficientFundsInfo;
  estimated?: boolean;
  onClose: () => void;
}

/** The same notice as a toast, outside dialogs: it stays until it is closed (its "Add balance" stays reachable). */
export function InsufficientFundsToast({ info, estimated = false, onClose }: InsufficientFundsToastProps) {
  return (
    <Toast severity="warning" title="Insufficient balance" action={addBalanceButton} onClose={onClose}>
      {describeFunds(info, estimated)}
    </Toast>
  );
}
