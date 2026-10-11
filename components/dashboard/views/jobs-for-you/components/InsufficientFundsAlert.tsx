"use client";

import React from "react";
import NextLink from "next/link";
import { Alert, AlertTitle, Button } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { formatCurrency } from "@/lib/formatters";
import { formatEstimatedCost, type InsufficientFundsInfo } from "@/lib/jobs/jobUtils";

export const BILLING_PATH = "/dashboard/billing";

export interface InsufficientFundsAlertProps {
  info: InsufficientFundsInfo;
  /**
   * The required amount and the shortfall come from an estimate: written
   * like one ("about $0.06"). The available balance stays exact.
   */
  estimated?: boolean;
  sx?: SxProps<Theme>;
}

/** Not enough balance (a 402, or an estimate above it): required, available and shortfall amounts with an "Add balance" link. */
export default function InsufficientFundsAlert({ info, estimated = false, sx }: InsufficientFundsAlertProps) {
  const derived = (cents: number) => (estimated ? formatEstimatedCost(cents) : formatCurrency(cents));
  const parts = [
    info.requiredCents !== null && `Required ${derived(info.requiredCents)}`,
    info.availableCents !== null && `available ${formatCurrency(info.availableCents)}`,
    info.shortfallCents !== null && `short by ${derived(info.shortfallCents)}`,
  ].filter(Boolean);

  return (
    <Alert
      severity="warning"
      sx={sx}
      action={
        <Button component={NextLink} href={BILLING_PATH} color="inherit" size="small">
          Add balance
        </Button>
      }
    >
      <AlertTitle>Insufficient balance</AlertTitle>
      {parts.length > 0 ? `${parts.join(", ")}.` : "Add balance to continue."}
    </Alert>
  );
}
