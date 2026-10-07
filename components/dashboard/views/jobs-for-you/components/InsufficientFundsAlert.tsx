"use client";

import React from "react";
import NextLink from "next/link";
import { Alert, AlertTitle, Button } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { formatCurrency } from "@/lib/formatters";
import type { InsufficientFundsInfo } from "@/lib/jobs/jobUtils";

export const BILLING_PATH = "/dashboard/billing";

export interface InsufficientFundsAlertProps {
  info: InsufficientFundsInfo;
  sx?: SxProps<Theme>;
}

/** 402 state: required, available and shortfall amounts with an "Add balance" link. */
export default function InsufficientFundsAlert({ info, sx }: InsufficientFundsAlertProps) {
  const parts = [
    info.requiredCents !== null && `Required ${formatCurrency(info.requiredCents)}`,
    info.availableCents !== null && `available ${formatCurrency(info.availableCents)}`,
    info.shortfallCents !== null && `short by ${formatCurrency(info.shortfallCents)}`,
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
