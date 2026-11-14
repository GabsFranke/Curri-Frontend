"use client";

import { useEffect, useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import { visuallyHidden } from "@mui/utils";
import SliderRow from "@/components/ui/SliderRow";
import SwitchRow from "@/components/ui/SwitchRow";
import { REDUCED_MOTION, inBlur } from "@/components/landing/motion";
import { MODEL_PRICES, MONTHLY_PLAN, SIGNUP_CREDIT, estimateMonth, formatMoney, formatWholeMoney, type PricedModel } from "@/lib/pricing";
import Segmented from "./Segmented";

const MODEL_OPTIONS = (Object.keys(MODEL_PRICES) as PricedModel[]).map((key) => ({
  value: key,
  label: MODEL_PRICES[key].label,
}));
const MIN_CVS = 1;
const MAX_CVS = 30;
/** How long the estimate rests before screen readers hear it, in ms: dragging the slider announces only where it stops. */
const ANNOUNCE_DELAY_MS = 500;

/** A number that cross-fades in (`inBlur`) each time it changes after the first render. */
function Changing({ value }: { value: string }) {
  const [first] = useState(value);
  const [moved, setMoved] = useState(false);
  if (!moved && value !== first) setMoved(true);
  return (
    <Box component="span" key={value} className={moved ? "in" : undefined} sx={{ display: "inline-block" }}>
      {value}
    </Box>
  );
}

/** The mono font for numbers, in a type variant when given (the `typography` sx key would put the variant's font back). */
const monoSx = (theme: Theme, variant?: "body2" | "caption") => ({
  ...(variant ? theme.typography[variant] : {}),
  fontFamily: theme.tokens.font.mono,
  fontVariantNumeric: "tabular-nums",
});

export interface CostEstimateProps {
  /** The model from the page's own control; without it the card shows its own. */
  model?: PricedModel;
  /** Where the monthly plan callout links: the pricing page, or its plans when the card is on that page. */
  plansHref?: string;
  /** The id of a heading outside the card that names it. */
  labelledBy?: string;
}

/**
 * What a first month costs: pick a model (unless the page has picked one),
 * a number of CVs and the profile import, and see the total, how much of the
 * sign-up credit it uses and the lines that make it up. Every price and sum
 * comes from `lib/pricing`; all of it is an estimate.
 */
export default function CostEstimate({ model: pageModel, plansHref = "/pricing", labelledBy }: CostEstimateProps) {
  const t = useTranslations("common");
  const locale = useLocale();
  const money = (value: number) => formatMoney(value, locale);
  const id = useId();
  const [ownModel, setOwnModel] = useState<PricedModel>("glm");
  const [cvs, setCvs] = useState(6);
  const [withImport, setWithImport] = useState(true);

  const model = pageModel ?? ownModel;
  const prices = MODEL_PRICES[model];
  const estimate = estimateMonth(model, cvs, withImport);
  const covered = estimate.due === 0;
  // The meter spans the credit, or the whole cost once it runs past the credit.
  const span = Math.max(estimate.subtotal, SIGNUP_CREDIT);
  const share = (amount: number) => `${(amount / span) * 100}%`;
  const credit = formatWholeMoney(SIGNUP_CREDIT, locale);
  const summary = covered
    ? t("costEstimate.summaryCovered", { count: cvs, model: prices.label, credit })
    : t("costEstimate.summaryOver", { count: cvs, model: prices.label, due: money(estimate.due), credit });
  const spoken = t("costEstimate.spoken", { total: money(estimate.subtotal), summary });
  const [announced, setAnnounced] = useState(spoken);
  useEffect(() => {
    const timer = setTimeout(() => setAnnounced(spoken), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [spoken]);

  const lines = [
    ...(withImport ? [{ id: "import", label: t("costEstimate.import"), amount: estimate.importCost }] : []),
    { id: "cvs", label: t("costEstimate.cvsLine", { count: cvs, price: money(prices.cv) }), amount: estimate.cvsCost },
    { id: "credit", label: t("costEstimate.signUpCredit"), amount: -estimate.credit },
    { id: "due", label: t("costEstimate.due"), amount: estimate.due, strong: true },
    { id: "left", label: t("costEstimate.creditLeft"), amount: estimate.left },
  ];

  return (
    <Box
      role="group"
      aria-labelledby={labelledBy ?? `${id}-title`}
      sx={(theme) => ({
        containerType: "inline-size",
        minWidth: 0,
        borderRadius: `${theme.tokens.radius.lg}px`,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        "& .in": { animation: `${inBlur} ${theme.tokens.motion.slow}ms ${theme.tokens.motion.easing}` },
        [REDUCED_MOTION]: { "& .in": { animation: "none" } },
      })}
    >
      <Box
        sx={(theme) => ({
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gridTemplateAreas: `"head" "controls" "result" "lines" "foot"`,
          rowGap: 2.5,
          p: { xs: 2, sm: 3 },
          [theme.containerQueries.up(640)]: {
            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
            gridTemplateAreas: `"head head" "controls lines" "result lines" "foot foot"`,
            columnGap: 5,
          },
        })}
      >
        <Typography
          id={`${id}-title`}
          variant="caption"
          component="p"
          sx={[{
            color: "text.secondary"
          }, (theme) => ({ gridArea: "head", m: 0, fontFamily: theme.tokens.font.mono, letterSpacing: "0.1em", textTransform: "uppercase" })]}>
          {t("costEstimate.title")}
        </Typography>

        <Box sx={{ gridArea: "controls", display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
          {!pageModel && (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Typography id={`${id}-model`} variant="body2" component="span">
                {t("costEstimate.model")}
              </Typography>
              <Segmented labelledBy={`${id}-model`} value={ownModel} onChange={setOwnModel} options={MODEL_OPTIONS} />
            </Box>
          )}
          <SliderRow label={t("costEstimate.cvsThisMonth")} value={cvs} min={MIN_CVS} max={MAX_CVS} step={1} onChange={setCvs} />
          <SwitchRow label={t("costEstimate.includeImport")} checked={withImport} onChange={setWithImport} />
        </Box>

        <Box sx={{ gridArea: "result", minWidth: 0 }}>
          <Box aria-live="polite" aria-atomic="true" sx={visuallyHidden}>
            {announced}
          </Box>
          {/* Read through the live region above, once the numbers settle. */}
          <Box aria-hidden>
            <Typography
              component="p"
              sx={(theme) => ({
                ...monoSx(theme),
                m: 0,
                fontSize: theme.typography.pxToRem(44),
                fontWeight: 500,
                lineHeight: 1.1,
                letterSpacing: "-0.03em",
              })}
            >
              <Changing value={money(estimate.subtotal)} />
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                mt: 0.75
              }}>
              <Changing value={summary} />
            </Typography>
          </Box>

          <Box
            role="meter"
            aria-label={t("costEstimate.meter")}
            aria-valuemin={0}
            aria-valuemax={SIGNUP_CREDIT}
            aria-valuenow={estimate.credit}
            aria-valuetext={
              covered
                ? t("costEstimate.meterCovered", { used: money(estimate.credit), total: money(SIGNUP_CREDIT) })
                : t("costEstimate.meterOver", { total: money(SIGNUP_CREDIT), due: money(estimate.due) })
            }
            sx={(theme) => ({
              display: "flex",
              height: 8,
              mt: 2.5,
              borderRadius: `${theme.tokens.radius.pill}px`,
              overflow: "hidden",
              bgcolor: "primary.soft",
              "& > span": {
                height: "100%",
                transition: `width ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
                [REDUCED_MOTION]: { transition: "none" },
              },
            })}
          >
            <Box component="span" data-part="used" sx={{ width: share(estimate.credit), bgcolor: "primary.main" }} />
            <Box component="span" data-part="left" sx={{ width: share(estimate.left) }} />
            <Box
              component="span"
              data-part="over"
              sx={(theme) => ({
                width: share(estimate.due),
                boxSizing: "border-box",
                // Hatched in the error colour on the card's colour, and set off from the used credit by a gap of
                // the card's colour, so it never reads as more of the credit, whatever the theme's primary.
                borderLeft: covered ? 0 : `2px solid ${theme.palette.background.paper}`,
                backgroundImage: `repeating-linear-gradient(-45deg, ${theme.palette.error.main} 0 3px, ${theme.palette.background.paper} 3px 6px)`,
              })}
            />
          </Box>
          <Box
            aria-hidden
            sx={(theme) => ({
              ...monoSx(theme, "caption"),
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              columnGap: 2,
              mt: 1,
              color: "text.secondary",
            })}
          >
            <span>
              {t("costEstimate.creditUsed", { used: money(estimate.credit), total: money(SIGNUP_CREDIT) })}
            </span>
            {covered ? (
              <span>{t("costEstimate.left", { left: money(estimate.left) })}</span>
            ) : (
              <Box component="span" sx={{ color: "error.text" }}>
                {t("costEstimate.youPay", { due: money(estimate.due) })}
              </Box>
            )}
          </Box>
        </Box>

        <Box sx={{ gridArea: "lines", display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
          <Box
            component="table"
            sx={(theme) => ({
              width: "100%",
              borderCollapse: "collapse",
              typography: "body2",
              "& th, & td": { py: 1.25, borderBottom: `1px solid ${theme.palette.divider}`, verticalAlign: "baseline" },
              "& tr:first-of-type > *": { borderTop: `1px solid ${theme.palette.divider}` },
              "& th": { textAlign: "left", fontWeight: 400, color: "text.secondary", pr: 2 },
              "& td": { ...monoSx(theme), textAlign: "right", whiteSpace: "nowrap" },
              "& tr[data-strong] > *": { color: "text.primary", fontWeight: 600 },
            })}
          >
            <Box component="caption" sx={visuallyHidden}>
              {t("costEstimate.caption")}
            </Box>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id} data-strong={line.strong || undefined}>
                  <th scope="row">{line.label}</th>
                  <td>
                    <Changing value={money(line.amount)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Box>

          {!covered && (
            <Box
              data-testid="cost-estimate-plan"
              sx={(theme) => ({
                typography: "body2",
                p: 1.5,
                borderRadius: `${theme.tokens.radius.md}px`,
                bgcolor: "primary.soft",
                border: 1,
                borderColor: "primary.line",
              })}
            >
              {t.rich("costEstimate.plan", {
                credits: formatWholeMoney(MONTHLY_PLAN.credits, locale),
                price: formatWholeMoney(MONTHLY_PLAN.price, locale),
                count: estimate.monthlyCvs,
                model: prices.label,
                link: (chunks) => (
                  <Link component={LocaleLink} href={plansHref} sx={{ color: "primary.text", fontWeight: 600 }}>
                    {chunks}
                  </Link>
                ),
              })}
            </Box>
          )}
        </Box>

        <Typography
          variant="caption"
          component="p"
          sx={{
            color: "text.secondary",
            gridArea: "foot",
            m: 0
          }}>
          {t("costEstimate.note")}
        </Typography>
      </Box>
    </Box>
  );
}
