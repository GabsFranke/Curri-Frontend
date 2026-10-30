"use client";

import React from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import TablePagination from "@mui/material/TablePagination";
import type { Theme } from "@mui/material/styles";
import { visuallyHidden } from "@mui/utils";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import type { Transaction, TransactionCategory, TransactionType } from "@/types/billing.types";
import EmptyState from "@/components/ui/EmptyState";
import Toolbar from "@/components/ui/Toolbar";
import SettingsSection from "@/components/ui/SettingsSection";
import { formatCredit, formatDate } from "@/lib/formatters";

const TYPE_LABELS: Record<TransactionType, string> = {
  PURCHASE: "Purchase",
  DEDUCTION: "Usage",
  REFUND: "Refund",
  SUBSCRIPTION_CREDIT: "Subscription",
  ADJUSTMENT: "Adjustment",
  PROMOTIONAL_CREDIT: "Promotional credit",
};

/** A kind as plain words, also one this page does not know yet: "SOME_KIND" as "Some kind". */
const typeLabel = (type: string): string =>
  TYPE_LABELS[type as TransactionType] ?? type.charAt(0) + type.slice(1).toLowerCase().replace(/_/g, " ");

const CATEGORY_OPTIONS = [
  { value: "ALL", label: "All" },
  { value: "CREDIT", label: "Credit" },
  { value: "DEDUCTION", label: "Usage" },
];

/** Dollars and cents to the nearest cent, and "<$0.01" above zero but under a cent. */
const formatAmount = (cents: number): string =>
  cents > 0 && cents < 1 ? "<$0.01" : (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

/**
 * A line's amount in dollars and cents: usage as it is ("$0.46", under a cent
 * "<$0.01"), money in with a plus ("+$10.00"), and a refund or adjustment that
 * takes money out of the balance with a minus ("-$10.00").
 */
export const formatLineAmount = (amountCents: number, type: TransactionType): string => {
  const amount = formatAmount(Math.abs(amountCents));
  if (type === "DEDUCTION") return amount;
  if (amountCents > 0) return `+${amount}`;
  return amountCents < 0 ? `-${amount}` : amount;
};

/** What a line's amount is, for screen readers: the sign alone is easy to miss. */
const amountLabel = (amountCents: number, type: TransactionType): string =>
  type === "DEDUCTION" ? "cost" : amountCents > 0 ? "credit" : "removed from balance";

/** The receipt paper: the home page receipt's colours, mono type, dashed rules and a torn bottom edge. */
const receiptSx = (theme: Theme) => {
  const { paper, font } = theme.tokens;
  const opaque = theme.palette.common.black;
  const mask =
    `linear-gradient(${opaque} 0 0) top / 100% calc(100% - 10px) no-repeat, ` +
    `conic-gradient(from -45deg at bottom, transparent, ${opaque} 1deg 89deg, transparent 90deg) bottom / 20px 10px repeat-x`;
  return {
    px: { xs: 2, sm: 2.5 },
    pt: 2.5,
    pb: 4,
    // The variant first: its font family would replace the mono one.
    typography: "body2",
    fontFamily: font.mono,
    bgcolor: paper.bg,
    color: paper.ink,
    mask,
    WebkitMask: mask,
    "& .rule": { borderTop: `1px dashed ${paper.rule}` },
    "& .lead": { flex: 1, minWidth: 12, borderBottom: `1px dotted ${paper.rule}`, transform: "translateY(-4px)" },
    "& .meta": { typography: "caption", fontFamily: font.mono, color: paper.muted, overflowWrap: "anywhere" },
    "& .credit": { color: paper.okInk },
  } as const;
};

/** One line of the receipt: the action, a dotted leader and the amount; its date, kind, model and the balance after it below. */
function ReceiptLine({ transaction, model, ruled }: { transaction: Transaction; model?: string; ruled: boolean }) {
  const amountCents = Number(transaction.amount_cents);
  const kind = typeLabel(transaction.type);
  const meta = [formatDate(transaction.created_at), kind, model].filter(Boolean).join(" · ");
  return (
    <Box component="li">
      {ruled && <Box className="rule" aria-hidden sx={{ my: 1.25 }} />}
      <Box sx={{ display: "flex", gap: 1, alignItems: "baseline" }}>
        <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
          {transaction.description || kind}
        </Box>
        <Box component="span" className="lead" aria-hidden />
        <Box component="span" className={amountCents > 0 ? "credit" : undefined} sx={{ whiteSpace: "nowrap" }}>
          {formatLineAmount(amountCents, transaction.type)}
          <Box component="span" sx={visuallyHidden}>
            {` ${amountLabel(amountCents, transaction.type)}`}
          </Box>
        </Box>
      </Box>
      <Box className="meta" sx={{ mt: 0.25, display: "flex", flexWrap: "wrap", columnGap: 1.5 }}>
        <span>{meta}</span>
        {/* Right-aligned, on its own line when the meta wraps. */}
        <Box component="span" sx={{ ml: "auto" }}>
          balance {formatCredit(Number(transaction.balance_after_cents))}
        </Box>
      </Box>
    </Box>
  );
}

export interface UsageReceiptProps {
  transactions: Transaction[];
  isLoading?: boolean;
  error?: string | null;
  category: TransactionCategory | "ALL";
  onCategoryChange: (category: TransactionCategory | "ALL") => void;
  page: number;
  rowsPerPage: number;
  onPageChange: (event: unknown, newPage: number) => void;
  onRowsPerPageChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  /** The models config, to name a line's model; an id it does not list shows as it is. */
  models?: { id: string; name: string }[];
}

/**
 * The usage history as a receipt: each line is the action and what it cost
 * (or the credit it added), with its date, kind, model and the balance after
 * it underneath. Filtered by kind, a page at a time.
 */
export function UsageReceipt({
  transactions,
  isLoading = false,
  error = null,
  category,
  onCategoryChange,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  models = [],
}: UsageReceiptProps) {
  // The exact id first, then the same id in another case ("glm-5.1" for "GLM-5.1").
  const modelName = (id: string) =>
    (models.find((model) => model.id === id) ?? models.find((model) => model.id.toLowerCase() === id.toLowerCase()))
      ?.name ?? id;
  const modelLabel = (transaction: Transaction) =>
    transaction.metadata?.modelName
      ?.split(",")
      .map((id) => id.trim())
      // The backend records "unknown" when it could not tell the model.
      .filter((id) => id && id.toLowerCase() !== "unknown")
      .map(modelName)
      .join(", ");

  const body = () => {
    if (isLoading) {
      return (
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress />
        </Box>
      );
    }
    if (error) {
      return <Alert severity="error">{error}</Alert>;
    }

    if (transactions.length === 0) {
      return (
        <EmptyState
          icon={<ReceiptLongOutlinedIcon />}
          title="No transactions yet"
          description="What each action costs and every credit you add show up here."
          action={{ label: "Add credit", href: "#add-credit" }}
        />
      );
    }

    const lines = transactions.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
    return (
      <>
        {/* The hairline follows the torn edge: a drop shadow on a wrapper of the masked paper. */}
        <Box sx={(theme) => ({ filter: `drop-shadow(0 0 1px ${theme.palette.divider})` })}>
          <Box sx={receiptSx} data-testid="usage-receipt">
            {/* role="list": without its bullets Safari no longer reads a list as one. */}
            <Box component="ul" role="list" aria-label="Transactions" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {lines.map((transaction, index) => (
                <ReceiptLine
                  key={transaction.id}
                  transaction={transaction}
                  model={modelLabel(transaction)}
                  ruled={index > 0}
                />
              ))}
            </Box>
          </Box>
        </Box>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25, 50]}
          component="div"
          count={transactions.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={onPageChange}
          onRowsPerPageChange={onRowsPerPageChange}
          labelDisplayedRows={({ from, to, count }) => `${from}-${to} of ${count}`}
          // Wraps in a narrow column instead of cutting off the page arrows.
          sx={{ "& .MuiTablePagination-toolbar": { flexWrap: "wrap", justifyContent: "flex-end", pl: 0 } }}
        />
      </>
    );
  };

  return (
    <SettingsSection id="usage" title="Usage history">
      <Toolbar
        filters={{
          label: "Transaction category",
          options: CATEGORY_OPTIONS,
          value: category,
          onChange: (value) => onCategoryChange(value as TransactionCategory | "ALL"),
        }}
      />
      {body()}
    </SettingsSection>
  );
}
