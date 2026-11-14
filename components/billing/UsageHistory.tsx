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
import { formatCredit, formatCurrency, formatDate } from "@/lib/formatters";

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

/** Under this width the history's rows fold into two lines. */
const FOLD_WIDTH = 560;

/**
 * A line's amount in dollars and cents: usage as it is ("$0.46", under a cent
 * "<$0.01"), money in with a plus ("+$10.00"), and a refund or adjustment that
 * takes money out of the balance with a minus ("-$10.00").
 */
export const formatLineAmount = (amountCents: number, type: TransactionType): string => {
  const amount = formatCurrency(Math.abs(amountCents));
  if (type === "DEDUCTION") return amount;
  if (amountCents > 0) return `+${amount}`;
  return amountCents < 0 ? `-${amount}` : amount;
};

/** What a line's amount is, for screen readers: the sign alone is easy to miss. */
const amountLabel = (amountCents: number, type: TransactionType): string =>
  type === "DEDUCTION" ? "cost" : amountCents > 0 ? "credit" : "removed from balance";

/**
 * The columns: date, action (its kind and model under it), amount and the
 * balance after. Under `FOLD_WIDTH` a row folds into two lines: the action and
 * its amount, then the date with the kind and model after it, and the balance.
 */
export const rowGridSx = (theme: Theme) =>
  ({
    display: "grid",
    gridTemplateColumns: "11.5rem minmax(0, 1fr) 7rem 7.5rem",
    gridTemplateAreas: `"date action amount balance" "date meta amount balance"`,
    columnGap: 2,
    alignItems: "baseline",
    [theme.containerQueries.down(FOLD_WIDTH)]: {
      gridTemplateColumns: "minmax(0, 1fr) auto",
      gridTemplateAreas: `"action amount" "sub balance"`,
      columnGap: 1.5,
    },
  }) as const;

/** A type variant in the mono font (the `typography` sx key would put the variant's font back). */
const monoSx = (theme: Theme, variant: "body2" | "caption") => ({
  ...theme.typography[variant],
  fontFamily: theme.tokens.font.mono,
  fontVariantNumeric: "tabular-nums",
});

/** One row: the date, the action with its kind and model, the amount and the balance after it. */
function HistoryRow({ transaction, model }: { transaction: Transaction; model?: string }) {
  const amountCents = Number(transaction.amount_cents);
  const kind = typeLabel(transaction.type);
  const credit = transaction.type !== "DEDUCTION" && amountCents > 0;
  return (
    <Box
      component="li"
      sx={(theme) => ({ ...rowGridSx(theme), py: 1.5, borderBottom: `1px solid ${theme.palette.divider}`, rowGap: 0.25 })}
    >
      <Box component="span" sx={{ gridArea: "action", typography: "body2", minWidth: 0, overflowWrap: "anywhere" }}>
        {transaction.description || kind}
      </Box>
      {/* Wide, its two parts sit in their own cells; folded, they run on as one line. */}
      <Box
        component="span"
        sx={(theme) => ({
          display: "contents",
          [theme.containerQueries.down(FOLD_WIDTH)]: {
            display: "block",
            gridArea: "sub",
            minWidth: 0,
            "& > span": { display: "inline" },
            // The space after the dot lets a long kind wrap onto its own line.
            "& > span + span::before": { content: '"· "', ml: 0.75, wordSpacing: 2 },
          },
        })}
      >
        <Box
          component="span"
          sx={(theme) => ({ ...monoSx(theme, "caption"), gridArea: "date", color: "text.secondary", whiteSpace: "nowrap" })}
        >
          {formatDate(transaction.created_at)}
        </Box>
        <Box component="span" sx={{ gridArea: "meta", typography: "caption", color: "text.secondary", minWidth: 0 }}>
          {[kind, model].filter(Boolean).join(" · ")}
        </Box>
      </Box>
      <Box
        component="span"
        data-credit={credit || undefined}
        sx={(theme) => ({
          ...monoSx(theme, "body2"),
          gridArea: "amount",
          textAlign: "right",
          whiteSpace: "nowrap",
          color: credit ? "success.text" : "text.primary",
        })}
      >
        {formatLineAmount(amountCents, transaction.type)}
        <Box component="span" sx={visuallyHidden}>
          {` ${amountLabel(amountCents, transaction.type)}`}
        </Box>
      </Box>
      <Box
        component="span"
        sx={(theme) => ({
          ...monoSx(theme, "body2"),
          gridArea: "balance",
          textAlign: "right",
          whiteSpace: "nowrap",
          color: "text.secondary",
          // Folded, the column header is gone: the word says what the number is.
          "& .label": visuallyHidden,
          [theme.containerQueries.down(FOLD_WIDTH)]: {
            ...monoSx(theme, "caption"),
            "& .label": { position: "static", width: "auto", height: "auto", margin: 0, clip: "auto", overflow: "visible", whiteSpace: "normal" },
          },
        })}
      >
        <span className="label">balance </span>
        {formatCredit(Number(transaction.balance_after_cents))}
      </Box>
    </Box>
  );
}

export interface UsageHistoryProps {
  /**
   * The current page's rows, fetched from the server with one row more than
   * `rowsPerPage`: that extra row says another page follows.
   */
  transactions: Transaction[];
  isLoading?: boolean;
  error?: string | null;
  category: TransactionCategory | "ALL";
  onCategoryChange: (category: TransactionCategory | "ALL") => void;
  page: number;
  rowsPerPage: number;
  onPageChange: (event: unknown, newPage: number) => void;
  onRowsPerPageChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  /** The models config, to name a row's model; an id it does not list shows as it is. */
  models?: { id: string; name: string }[];
}

/**
 * The usage history as a table: each row is the date, the action (its kind
 * and model under it), what it cost or the credit it added, and the balance
 * after it. Filtered by kind, a page at a time (the server pages it); the rows
 * fold into two lines in a narrow panel.
 */
export function UsageHistory({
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
}: UsageHistoryProps) {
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

    const rows = transactions.slice(0, rowsPerPage);
    const hasMore = transactions.length > rowsPerPage;
    return (
      <>
        <Box data-testid="usage-history" sx={{ containerType: "inline-size" }}>
          {/* The column labels; the rows are a list, so screen readers hear each row's own words instead. */}
          <Box
            aria-hidden
            sx={(theme) => ({
              ...rowGridSx(theme),
              gridTemplateAreas: `"date action amount balance"`,
              pb: 1,
              borderBottom: `1px solid ${theme.palette.divider}`,
              ...monoSx(theme, "caption"),
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "text.secondary",
              "& > :nth-of-type(n + 3)": { textAlign: "right" },
              [theme.containerQueries.down(FOLD_WIDTH)]: { display: "none" },
            })}
          >
            <span>Date</span>
            <span>Action</span>
            <span>Amount</span>
            <span>Balance after</span>
          </Box>
          {/* role="list": without its bullets Safari no longer reads a list as one. */}
          <Box component="ul" role="list" aria-label="Transactions" sx={{ listStyle: "none", m: 0, p: 0 }}>
            {rows.map((transaction) => (
              <HistoryRow key={transaction.id} transaction={transaction} model={modelLabel(transaction)} />
            ))}
          </Box>
        </Box>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25, 50]}
          component="div"
          // The server sends no total: -1 means more follow.
          count={hasMore ? -1 : page * rowsPerPage + rows.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={onPageChange}
          onRowsPerPageChange={onRowsPerPageChange}
          labelDisplayedRows={({ from, to, count }) =>
            count === -1 ? `${from}-${to} of more than ${to}` : `${from}-${to} of ${count}`
          }
          // Wraps in a narrow panel instead of cutting off the page arrows.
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
