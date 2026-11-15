"use client";

import { useTranslations } from "next-intl";
import { Link as NextLink } from "@/i18n/navigation";
import { Alert, AlertTitle, Button } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import Toast from "@/components/common/Toast";
import { formatCredit, formatCurrency } from "@/lib/formatters";
import { formatEstimatedCost, type InsufficientFundsInfo } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { JobsText } from "@/lib/jobs/jobsText";
import type { JobsT } from "../jobsT";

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
function describeFunds(info: InsufficientFundsInfo, estimated: boolean, t: JobsT, text: JobsText): string {
  const { locale } = text;
  const derived = (cents: number) => (estimated ? formatEstimatedCost(cents, text) : formatCurrency(cents, locale));
  const parts = [
    info.requiredCents !== null && t("insufficientFunds.required", { amount: derived(info.requiredCents) }),
    info.availableCents !== null && t("insufficientFunds.available", { amount: formatCredit(info.availableCents, locale) }),
    info.shortfallCents !== null && t("insufficientFunds.shortBy", { amount: derived(info.shortfallCents) }),
  ].filter(Boolean);
  return parts.length > 0 ? t("insufficientFunds.summary", { parts: parts.join(", ") }) : t("insufficientFunds.fallback");
}

const addBalanceButton = (label: string) => (
  <Button component={NextLink} href={BILLING_PATH} color="inherit" size="small">
    {label}
  </Button>
);

/** Not enough balance (a 402, or an estimate above it): required, available and shortfall amounts with an "Add balance" link. */
export default function InsufficientFundsAlert({ info, estimated = false, sx }: InsufficientFundsAlertProps) {
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  return (
    <Alert severity="warning" sx={sx} action={addBalanceButton(t("insufficientFunds.addBalance"))}>
      <AlertTitle>{t("insufficientFunds.title")}</AlertTitle>
      {describeFunds(info, estimated, t, text)}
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
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  return (
    <Toast
      severity="warning"
      title={t("insufficientFunds.title")}
      action={addBalanceButton(t("insufficientFunds.addBalance"))}
      onClose={onClose}
    >
      {describeFunds(info, estimated, t, text)}
    </Toast>
  );
}
