"use client";

import React from "react";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Chip from "@mui/material/Chip";
import { getTransactions } from "@/lib/apiClient";
import type { TransactionType } from "@/types/billing.types";
import logger from "@/lib/logger";

interface TransactionHistoryProps {
  /**
   * Maximum number of transactions to display
   * @default 50
   */
  limit?: number;
  /**
   * Refresh interval in milliseconds (0 to disable)
   * @default 0
   */
  refreshInterval?: number;
  /**
   * Enable auto-refresh (alias for refreshInterval)
   * @default false
   */
  autoRefresh?: boolean;
}

/**
 * Formats amount in cents to USD currency string
 */
const formatAmount = (amountCents: number): string => {
  const dollars = Math.abs(amountCents) / 100;
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(dollars);
  
  return amountCents < 0 ? `-${formatted}` : `+${formatted}`;
};

/**
 * Formats date string to readable format
 */
const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

/**
 * Gets color and label for transaction type
 */
const getTransactionTypeInfo = (
  type: TransactionType
): { color: "success" | "error" | "info" | "warning" | "default"; label: string } => {
  switch (type) {
    case "PURCHASE":
      return { color: "success", label: "Purchase" };
    case "DEDUCTION":
      return { color: "error", label: "Usage" };
    case "REFUND":
      return { color: "warning", label: "Refund" };
    case "SUBSCRIPTION_CREDIT":
      return { color: "info", label: "Subscription" };
    case "ADJUSTMENT":
      return { color: "default", label: "Adjustment" };
    default:
      return { color: "default", label: type };
  }
};

const TransactionHistory: React.FC<TransactionHistoryProps> = ({
  limit = 50,
  refreshInterval = 0,
  autoRefresh = false,
}) => {
  // Convert autoRefresh boolean to refreshInterval if provided
  const effectiveRefreshInterval = autoRefresh && refreshInterval === 0 ? 30000 : refreshInterval;
  // Use SWR for automatic caching and revalidation
  const { data: transactions, error, isLoading } = useSWR(
    `/api/v1/billing/transactions?limit=${limit}`,
    () => getTransactions(limit),
    {
      refreshInterval: effectiveRefreshInterval,
      revalidateOnFocus: true,
      onSuccess: (data) => {
        logger.debug("[TransactionHistory] Transactions loaded:", data?.length || 0);
      },
      onError: (err) => {
        logger.error("[TransactionHistory] Failed to load transactions:", err);
      },
    }
  );

  if (isLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          py: 4,
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {error instanceof Error ? error.message : "Failed to load transactions"}
      </Alert>
    );
  }

  if (!transactions || transactions.length === 0) {
    return (
      <Alert severity="info" sx={{ mb: 2 }}>
        No transactions yet. Purchase credits to get started!
      </Alert>
    );
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Transaction History
      </Typography>
      <TableContainer component={Paper} sx={{ mt: 2 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Description</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell align="right">Balance After</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {transactions.map((transaction) => {
              const typeInfo = getTransactionTypeInfo(transaction.type);
              return (
                <TableRow key={transaction.id} hover>
                  <TableCell>
                    <Typography variant="body2">
                      {formatDate(transaction.created_at)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={typeInfo.label}
                      color={typeInfo.color}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {transaction.description || "—"}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 500,
                        color:
                          transaction.amount_cents > 0
                            ? "success.main"
                            : "error.main",
                      }}
                    >
                      {formatAmount(transaction.amount_cents)}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {formatAmount(transaction.balance_after_cents)}
                    </Typography>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export default TransactionHistory;
