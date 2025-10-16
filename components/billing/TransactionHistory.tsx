"use client";

import React from "react";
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
import type { Transaction, TransactionType } from "@/types/billing.types";
import { formatTransactionAmount, formatDate } from "@/lib/formatters";

interface TransactionHistoryProps {
  /**
   * Array of transactions to display
   */
  transactions: Transaction[];
  /**
   * Whether data is loading
   */
  isLoading?: boolean;
  /**
   * Error message if any
   */
  error?: string | null;
}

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
  transactions,
  isLoading = false,
  error = null,
}) => {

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
        {error}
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
      <Typography variant="h6" fontWeight={600} gutterBottom>
        Transaction History
      </Typography>
      <TableContainer component={Paper} variant="outlined" sx={{ mt: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Description</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600 }}>Amount</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600 }}>Balance</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {transactions.map((transaction) => {
              const typeInfo = getTransactionTypeInfo(transaction.type);
              return (
                <TableRow key={transaction.id} hover>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {formatDate(transaction.created_at)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={typeInfo.label}
                      color={typeInfo.color}
                      size="small"
                      sx={{ minWidth: 80 }}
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
                        fontWeight: 600,
                        color:
                          transaction.amount_cents > 0
                            ? "success.main"
                            : "error.main",
                      }}
                    >
                      {formatTransactionAmount(transaction.amount_cents)}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {formatTransactionAmount(transaction.balance_after_cents)}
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
