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
import TablePagination from "@mui/material/TablePagination";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Chip from "@mui/material/Chip";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import type {
  Transaction,
  TransactionType,
  TransactionCategory,
} from "@/types/billing.types";
import {
  formatTransactionAmount,
  formatCurrency,
  formatDate,
} from "@/lib/formatters";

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
  /**
   * The current transaction category filter
   */
  category: TransactionCategory | "ALL";
  /**
   * Callback to handle category change
   */
  onCategoryChange: (category: TransactionCategory | "ALL") => void;
  /**
   * Current page number
   */
  page: number;
  /**
   * Number of rows per page
   */
  rowsPerPage: number;
  /**
   * Callback to handle page change
   */
  onPageChange: (event: unknown, newPage: number) => void;
  /**
   * Callback to handle rows per page change
   */
  onRowsPerPageChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Gets color and label for transaction type
 */
const getTransactionTypeInfo = (
  type: TransactionType
): {
  color: "success" | "error" | "info" | "warning" | "default";
  label: string;
} => {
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
  category,
  onCategoryChange,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
}) => {
  const handleCategoryChange = (
    _event: React.MouseEvent<HTMLElement>,
    newCategory: TransactionCategory | "ALL" | null
  ) => {
    if (newCategory) {
      onCategoryChange(newCategory);
    }
  };

  // Paginate transactions on client side
  const paginatedTransactions = transactions.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage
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
        {error}
      </Alert>
    );
  }

  const isEmpty = !transactions || transactions.length === 0;

  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell
              colSpan={5}
              sx={{ borderBottom: 1, borderColor: "divider" }}
            >
              <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                <ToggleButtonGroup
                  value={category}
                  exclusive
                  onChange={handleCategoryChange}
                  aria-label="transaction category"
                  size="small"
                >
                  <ToggleButton value="ALL" aria-label="all">
                    All
                  </ToggleButton>
                  <ToggleButton value="CREDIT" aria-label="credit">
                    Credit
                  </ToggleButton>
                  <ToggleButton value="DEDUCTION" aria-label="deduction">
                    Usage
                  </ToggleButton>
                </ToggleButtonGroup>
              </Box>
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
            <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
            <TableCell sx={{ fontWeight: 600 }}>Description</TableCell>
            <TableCell align="right" sx={{ fontWeight: 600 }}>
              Amount
            </TableCell>
            <TableCell align="right" sx={{ fontWeight: 600 }}>
              Balance
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {isEmpty ? (
            <TableRow>
              <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                <Typography variant="body2" color="text.secondary">
                  No transactions yet
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            paginatedTransactions.map((transaction) => {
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
                      {formatCurrency(transaction.balance_after_cents)}
                    </Typography>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
      
      {/* MUI TablePagination */}
      {!isEmpty && (
        <TablePagination
          rowsPerPageOptions={[5, 10, 25, 50]}
          component="div"
          count={transactions.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={onPageChange}
          onRowsPerPageChange={onRowsPerPageChange}
        />
      )}
    </TableContainer>
  );
};

export default TransactionHistory;
