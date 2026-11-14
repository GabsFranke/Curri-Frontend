"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Box,
  Button,
  ButtonBase,
  Drawer,
  FormControlLabel,
  IconButton,
  Link,
  Switch,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useFormatter, useTranslations } from "next-intl";
import { useTheme, type Theme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import LockIcon from "@mui/icons-material/Lock";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import { InspectorGroup } from "@/components/ui/Inspector";
import SidePanel from "@/components/ui/patterns/SidePanel";
import { REDUCED_MOTION_QUERY } from "@/lib/motion";
import {
  DEFAULT_SALARY_CURRENCY,
  DEFAULT_SALARY_PERIOD,
  EMPLOYMENT_TYPES,
  FILTER_GROUPS,
  MAX_ELIGIBLE_COUNTRIES,
  MATCH_TIER_FILTERS,
  SENIORITIES,
  countActiveValues,
  datePostedLabels,
  employmentTypeLabels,
  filterGroups,
  matchTierFilterLabels,
  matchTierRanges,
  seniorityLabels,
  countGroupValues,
  getFilterCategory,
  normalizeFilters,
  type FilterCategoryId,
  type FilterGroupId,
} from "@/lib/jobs/jobFilters";
import { EXCHANGE_RATES_CREDIT } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { DatePosted, FeedFacets, JobSearchFilters, SalaryFilterPeriod } from "@/types/jobs.types";
import CountryPicker from "./CountryPicker";
import { ChoiceChip, ChoiceChipRadios, SegmentedChoice, useCountedName } from "./FilterChoices";
import FilterTermInput from "./FilterTermInput";
import { LockedTooltip } from "./LockedControls";
import SalaryAmountInput from "./SalaryAmountInput";
import { useJobsAccess, type LockedFeature } from "../context/JobsAccessContext";
import type { JobsSearch } from "../context/JobsDataContext";

/** Delay between the last change in the panel and applying the filters: one list request per pause. */
export const FILTER_APPLY_DEBOUNCE_MS = 300;
/** Pages at least this wide dock the panel on their left; narrower ones get it over their left side. */
export const DOCKED_MIN_WIDTH = 960;
/** How long a group heading stays marked after a toolbar chip opened the panel at it. */
export const HIGHLIGHT_MS = 1400;

const DATE_WINDOWS: DatePosted[] = ["day", "3days", "week", "2weeks", "month"];
const YEARS_OPTIONS = [0, 1, 2, 3, 4, 5, 7, 10];

const visuallyHiddenSx = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

export interface FiltersReveal {
  category: FilterCategoryId;
  /** A new key asks again for the same category. */
  key: number;
}

export interface JobFiltersPanelProps {
  /** The page: it narrows beside the docked panel. */
  children: React.ReactNode;
  open: boolean;
  onClose: () => void;
  /** The applied filters (the URL's). */
  filters: JobSearchFilters;
  /** Applies the filters; the panel calls it once per pause in its changes. */
  onFiltersChange: (filters: JobSearchFilters) => void;
  /** `GET feed/facets` of the view; counts are left out while unknown. */
  facets?: FeedFacets;
  /** Jobs the list holds for the applied filters; null while they load. */
  total: number | null;
  /** The list counts within the board's newest N jobs (the public board's cap): the count says "of the newest N". */
  newestOf?: number;
  /** A toolbar chip's category: its group opens and scrolls into view, and its heading is marked briefly. */
  reveal?: FiltersReveal | null;
  /** The public board's search: the salary options are for its Location. */
  boardSearch?: JobsSearch;
  /** The panel finished closing (its content is gone). */
  onExited?: () => void;
  /** Id of the panel, which the Filters button controls (`aria-controls`). */
  id: string;
}

/** The props a page passes on to the panel: all of them but the page itself. */
export type JobFiltersProps = Omit<JobFiltersPanelProps, "children">;

/**
 * The filters side panel (E). It replaces the old filters dialog: one
 * column of the five filter groups, applied as they change. It wraps the
 * page and opens on its left, like a workspace's inspector, in the same
 * `SidePanel`.
 *
 * - On a page 960px or wider it docks as a column, on the left of `children`,
 *   which narrow to make room.
 * - On a narrower one it floats over the page's left side.
 * - On a phone it is a full-height sheet with "Show N jobs".
 *
 * The Filters button opens and closes it; the X, the edge tab and Escape
 * close it, and focus inside it goes back to the Filters button. Closed, it
 * leaves nothing at the page's edge.
 */
export default function JobFiltersPanel({
  children,
  open,
  onClose,
  onExited,
  id,
  ...bodyProps
}: JobFiltersPanelProps) {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down("sm"));
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const titleId = useId();
  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  return (
    <>
      <SidePanel
        id={id}
        labelledBy={titleId}
        name="filters"
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        dockedMinWidth={DOCKED_MIN_WIDTH}
        enabled={!phone}
        closeOnEscape
        onExited={onExited}
        panel={({ docked }) => (
          <FiltersBody
            {...bodyProps}
            titleId={titleId}
            onClose={onClose}
            // Floating over the results, the panel takes focus; docked, focus stays on the Filters button.
            focusOnOpen={!docked}
            reducedMotion={reducedMotion}
          />
        )}
      >
        {children}
      </SidePanel>

      {phone && (
        <Drawer
          anchor="bottom"
          open={open}
          onClose={onClose}
          transitionDuration={reducedMotion ? 0 : undefined}
          slotProps={{
            transition: { onExited: () => onExitedRef.current?.() },
            paper: {
              role: "dialog",
              "aria-modal": true,
              "aria-labelledby": titleId,
              id,
              sx: { height: "100%", maxHeight: "100%", backgroundImage: "none", display: "flex", flexDirection: "column" },
            },
          }}
        >
          <FiltersBody
            {...bodyProps}
            titleId={titleId}
            onClose={onClose}
            sheet
            focusOnOpen={false}
            reducedMotion={reducedMotion}
          />
        </Drawer>
      )}
    </>
  );
}

interface FiltersBodyProps
  extends Pick<
    JobFiltersPanelProps,
    "filters" | "onFiltersChange" | "facets" | "total" | "newestOf" | "reveal" | "boardSearch"
  > {
  titleId: string;
  onClose: () => void;
  /** The phone sheet: a footer with "Show N jobs". */
  sheet?: boolean;
  /** Focus moves to the title when the panel opens. */
  focusOnOpen: boolean;
  reducedMotion: boolean;
}

/** Adds or removes `value`, keeping the allowed order. */
function toggle<T extends string>(allowed: readonly T[], list: readonly T[] | undefined, value: T): T[] {
  const set = new Set(list ?? []);
  if (set.has(value)) set.delete(value);
  else set.add(value);
  return allowed.filter((item) => set.has(item));
}

/**
 * The panel's changes from `base` (the applied filters they started from),
 * moved onto `applied`: a field the panel changed keeps its value, every
 * other field takes the applied one.
 */
function rebaseFilters(draft: JobSearchFilters, base: JobSearchFilters, applied: JobSearchFilters): JobSearchFilters {
  const keys = new Set([...Object.keys(draft), ...Object.keys(base), ...Object.keys(applied)]) as Set<
    keyof JobSearchFilters
  >;
  const next: Record<string, unknown> = {};
  for (const key of keys) {
    const changed = JSON.stringify(draft[key]) !== JSON.stringify(base[key]);
    next[key] = changed ? draft[key] : applied[key];
  }
  return normalizeFilters(next as JobSearchFilters);
}

/**
 * The panel's content: the title with the live job count and Clear all, the
 * five groups (collapsible, each with its number of active values), and on
 * the phone sheet "Show N jobs". Changes apply after a short pause
 * (`FILTER_APPLY_DEBOUNCE_MS`), and a change still waiting applies when the
 * panel goes; the applied filters show here again once nothing waits.
 */
function FiltersBody({
  filters,
  onFiltersChange,
  facets,
  total,
  newestOf,
  reveal = null,
  boardSearch,
  titleId,
  onClose,
  sheet = false,
  focusOnOpen,
  reducedMotion,
}: FiltersBodyProps) {
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  const countedName = useCountedName();
  const format = useFormatter();
  const theme = useTheme();
  const { guest } = useJobsAccess();
  const idPrefix = useId();
  const [draft, setDraft] = useState<JobSearchFilters>(() => normalizeFilters(filters));
  const latestRef = useRef(draft);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A change waits to be applied: the count on screen is the one before it. */
  const [waiting, setWaiting] = useState(false);
  const onFiltersChangeRef = useRef(onFiltersChange);
  onFiltersChangeRef.current = onFiltersChange;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const groupRefs = useRef(new Map<FilterGroupId, HTMLElement>());
  const [highlighted, setHighlighted] = useState<FilterGroupId | null>(null);
  /** Results opens first, with every group that has a value when the panel opens. */
  const [openGroups] = useState(() => {
    const opened = FILTER_GROUPS.filter((group) => group.id === "results" || countGroupValues(draft, group.id) > 0);
    return new Set(opened.map((group) => group.id));
  });
  /**
   * The salary currency and period chosen in the Pay group; they outlive a
   * cleared amount. A null currency becomes the user's default one
   * (`salary-options`).
   */
  const [salaryChoice, setSalaryChoice] = useState<{ currency: string | null; period: SalaryFilterPeriod }>(() => ({
    currency: draft.salaryMin !== undefined ? (draft.salaryCurrency ?? DEFAULT_SALARY_CURRENCY) : null,
    period: draft.salaryPeriod ?? DEFAULT_SALARY_PERIOD,
  }));

  const apply = useCallback(() => {
    timerRef.current = null;
    setWaiting(false);
    onFiltersChangeRef.current(latestRef.current);
  }, []);

  /** Applies a change still waiting, at once. */
  const flush = useCallback(() => {
    if (timerRef.current === null) return;
    clearTimeout(timerRef.current);
    apply();
  }, [apply]);

  // A change still waiting applies when the panel goes.
  useEffect(() => flush, [flush]);

  /** The applied filters the panel's changes start from. */
  const baseRef = useRef(draft);
  // Filters changed elsewhere (a toolbar chip's x, Back) show here; a change of ours still waiting is
  // moved onto them, so it neither undoes them nor is lost.
  const appliedKey = JSON.stringify(normalizeFilters(filters));
  useEffect(() => {
    const applied = JSON.parse(appliedKey) as JobSearchFilters;
    const next = timerRef.current === null ? applied : rebaseFilters(latestRef.current, baseRef.current, applied);
    baseRef.current = applied;
    latestRef.current = next;
    setDraft(next);
  }, [appliedKey]);

  /** Shows `next` and applies it after the pause. */
  const stage = (next: JobSearchFilters) => {
    latestRef.current = next;
    setDraft(next);
    setWaiting(true);
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(apply, FILTER_APPLY_DEBOUNCE_MS);
  };

  /** Merges a patch (normalized: empty lists and false flags drop out). */
  const update = (patch: Partial<JobSearchFilters>) => stage(normalizeFilters({ ...latestRef.current, ...patch }));

  useEffect(() => {
    if (focusOnOpen && !reveal) titleRef.current?.focus({ preventScroll: true });
    // Only when the panel opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A toolbar chip: its group opens, scrolls to the top of the body, takes focus and is marked for a moment.
  useEffect(() => {
    if (!reveal) return;
    const group = getFilterCategory(reveal.category).group;
    const wrapper = groupRefs.current.get(group);
    const details = wrapper?.querySelector("details");
    const summary = details?.querySelector("summary");
    const body = bodyRef.current;
    if (!wrapper || !details || !summary || !body) return;
    details.open = true;
    const top = body.scrollTop + wrapper.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
    if (typeof body.scrollTo === "function") body.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
    else body.scrollTop = top;
    summary.focus({ preventScroll: true });
    setHighlighted(group);
    const timer = setTimeout(() => setHighlighted(null), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
    // A new key asks again; reduced motion only changes how it scrolls.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal?.key]);

  const activeCount = countActiveValues(draft);
  const settled = !waiting && total !== null;
  /** The last count of applied filters, kept (dimmed) while the next one loads. */
  const lastTotalRef = useRef(total);
  if (settled) lastTotalRef.current = total;
  const shownTotal = settled ? total : lastTotalRef.current;

  const clearAll = () => {
    stage({});
    // The button disables itself: focus goes to the title.
    titleRef.current?.focus({ preventScroll: true });
  };

  const fieldLabelSx = (labelTheme: Theme) => ({
    display: "block",
    typography: "overline",
    fontFamily: labelTheme.tokens.font.mono,
    lineHeight: 1.5,
    letterSpacing: "0.1em",
    color: "text.secondary",
  });
  const caption = (text: React.ReactNode) => (
    <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>
      {text}
    </Typography>
  );

  /**
   * A part of a group: a small mono label over its controls, and an optional
   * caption. A control given as a function gets the label's id and names
   * itself with it (a radio group) instead of sitting in a named group.
   */
  const field = (
    key: string,
    label: string,
    control: React.ReactNode | ((labelId: string) => React.ReactNode),
    note?: React.ReactNode
  ) => {
    const labelId = `${idPrefix}-${key}`;
    const namesItself = typeof control === "function";
    return (
      <Box
        role={namesItself ? undefined : "group"}
        aria-labelledby={namesItself ? undefined : labelId}
        sx={{ display: "flex", flexDirection: "column", gap: 1 }}
      >
        <Typography id={labelId} component="h3" sx={fieldLabelSx}>
          {label}
        </Typography>
        {namesItself ? control(labelId) : control}
        {note && caption(note)}
      </Box>
    );
  };

  const chipRow = (chips: React.ReactNode) => <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>{chips}</Box>;

  const switchRow = (label: string, checked: boolean, onChange: (checked: boolean) => void, count?: number) => (
    <FormControlLabel
      labelPlacement="start"
      control={
        <Switch
          size="small"
          checked={checked}
          onChange={(_event, next) => onChange(next)}
          // Its own role too: these input props replace the Switch's.
          slotProps={{ input: { role: "switch", "aria-label": countedName(label, count) } }}
        />
      }
      label={
        <Box component="span" sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
          <Box component="span" sx={{ flex: 1 }}>
            {label}
          </Box>
          {count !== undefined && (
            <Box
              component="span"
              aria-hidden
              sx={(countTheme) => ({ typography: "caption", fontFamily: countTheme.tokens.font.mono, color: "text.secondary" })}
            >
              {format.number(count)}
            </Box>
          )}
        </Box>
      }
      sx={{ mx: 0, gap: 1, justifyContent: "space-between", "& .MuiFormControlLabel-label": { flex: 1, typography: "body2" } }}
    />
  );

  const monoNumber = (chunks: React.ReactNode) => (
    <Box component="span" sx={{ fontFamily: theme.tokens.font.mono, color: "text.primary" }}>
      {chunks}
    </Box>
  );
  const dimNumber = (chunks: React.ReactNode) => (
    <Box component="span" sx={{ fontFamily: theme.tokens.font.mono }}>
      {chunks}
    </Box>
  );

  const renderGroup = (group: FilterGroupId) => {
    switch (group) {
      case "results":
        return (
          <>
            {field(
              "date",
              t("filtersPanel.datePosted"),
              (labelId) => (
                <ChoiceChipRadios<DatePosted | undefined>
                  labelledBy={labelId}
                  value={draft.datePosted}
                  onChange={(value) => update({ datePosted: value })}
                  options={[
                    ...DATE_WINDOWS.map((value) => ({ value, label: datePostedLabels(text)[value] })),
                    { value: undefined, label: t("filtersPanel.last2Months"), name: t("filtersPanel.last2MonthsDefault") },
                    { value: "any", label: datePostedLabels(text).any },
                  ]}
                />
              ),
              t("filtersPanel.datePostedNote")
            )}
            {guest
              ? // A visitor has no match scores.
                field("match", t("filtersPanel.matchScore"), <LockedRow label={t("filtersPanel.matchScore")} feature="match" />)
              : field(
                  "match",
                  t("filtersPanel.matchScore"),
                  chipRow(
                    MATCH_TIER_FILTERS.map((tier) => (
                      <ChoiceChip
                        key={tier}
                        label={matchTierFilterLabels(text)[tier]}
                        count={facets?.matchTiers[tier]}
                        selected={draft.matchTiers?.includes(tier) ?? false}
                        onClick={() => update({ matchTiers: toggle(MATCH_TIER_FILTERS, draft.matchTiers, tier) })}
                      />
                    ))
                  ),
                  t("filtersPanel.matchScoreNote", {
                    strong: matchTierRanges(text).strong,
                    good: matchTierRanges(text).moderate,
                    stretch: matchTierRanges(text).weak,
                  })
                )}
            {field(
              "exclude",
              t("filtersPanel.exclude"),
              <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
                {switchRow(t("filtersPanel.hideStale"), draft.hideStale === true, (checked) =>
                  update({ hideStale: checked })
                )}
                {guest
                  ? // A visitor has no viewed jobs to hide.
                    <LockedRow label={t("filtersPanel.hideViewed")} feature="viewed" />
                  : switchRow(t("filtersPanel.hideViewed"), draft.hideViewed === true, (checked) =>
                      update({ hideViewed: checked })
                    )}
              </Box>,
              // Applied jobs always leave All (they are in the Applied tab): no filter for them.
              guest ? undefined : t("filtersPanel.excludeNote")
            )}
          </>
        );
      case "role": {
        const years = draft.maxYearsExperience;
        // A value from the URL that is not offered is kept as an option.
        const yearOptions =
          years === undefined || YEARS_OPTIONS.includes(years)
            ? YEARS_OPTIONS
            : [...YEARS_OPTIONS, years].sort((a, b) => a - b);
        return (
          <>
            <FilterTermInput
              label={t("filtersPanel.titleIncludes")}
              values={draft.titleIncludes ?? []}
              onChange={(values) => update({ titleIncludes: values })}
              placeholder={t("filtersPanel.titleIncludesPlaceholder")}
            />
            <FilterTermInput
              label={t("filtersPanel.titleExcludes")}
              values={draft.titleExcludes ?? []}
              onChange={(values) => update({ titleExcludes: values })}
              placeholder={t("filtersPanel.titleExcludesPlaceholder")}
            />
            {caption(t("filtersPanel.termsNote"))}
            <FilterTermInput
              label={t("filtersPanel.keywordIncludes")}
              values={draft.keywordIncludes ?? []}
              onChange={(values) => update({ keywordIncludes: values })}
              placeholder={t("filtersPanel.keywordIncludesPlaceholder")}
            />
            <FilterTermInput
              label={t("filtersPanel.keywordExcludes")}
              values={draft.keywordExcludes ?? []}
              onChange={(values) => update({ keywordExcludes: values })}
              placeholder={t("filtersPanel.keywordExcludesPlaceholder")}
            />
            {caption(t("filtersPanel.keywordNote"))}
            {field(
              "seniority",
              t("filtersPanel.seniority"),
              chipRow(
                SENIORITIES.map((level) => (
                  <ChoiceChip
                    key={level}
                    label={seniorityLabels(text)[level]}
                    count={facets?.seniorities[level]}
                    selected={draft.seniorities?.includes(level) ?? false}
                    onClick={() => update({ seniorities: toggle(SENIORITIES, draft.seniorities, level) })}
                  />
                ))
              ),
              t("filtersPanel.seniorityNote")
            )}
            {field(
              "years",
              t("filtersPanel.years"),
              (labelId) => (
                <ChoiceChipRadios<number | undefined>
                  labelledBy={labelId}
                  value={years}
                  onChange={(value) => update({ maxYearsExperience: value })}
                  options={[
                    { value: undefined, label: t("filtersPanel.any") },
                    ...yearOptions.map((value) => ({
                      value,
                      label: value === 0 ? t("filtersPanel.yearsNone") : String(value),
                      name: value === 0 ? t("filtersPanel.yearsNoExperience") : t("filtersPanel.yearsUpTo", { count: value }),
                      numeric: value > 0,
                    })),
                  ]}
                />
              ),
              t("filtersPanel.yearsNote")
            )}
            {field(
              "type",
              t("filtersPanel.jobType"),
              chipRow(
                EMPLOYMENT_TYPES.map((type) => (
                  <ChoiceChip
                    key={type}
                    label={employmentTypeLabels(text)[type]}
                    count={facets?.employmentTypes[type]}
                    selected={draft.employmentTypes?.includes(type) ?? false}
                    onClick={() => update({ employmentTypes: toggle(EMPLOYMENT_TYPES, draft.employmentTypes, type) })}
                  />
                ))
              )
            )}
          </>
        );
      }
      case "location": {
        const unknownReach = facets?.reachUnknown ?? 0;
        const workplaceLabelId = `${idPrefix}-workplace`;
        return (
          <>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Typography id={workplaceLabelId} component="h3" sx={fieldLabelSx}>
                {t("filtersPanel.workplace")}
              </Typography>
              <SegmentedChoice
                fullWidth
                labelledBy={workplaceLabelId}
                value={draft.remote === undefined ? "any" : draft.remote ? "remote" : "onsite"}
                onChange={(value) => update({ remote: value === "any" ? undefined : value === "remote" })}
                options={[
                  { value: "any", label: t("filtersPanel.any"), count: facets?.total },
                  { value: "remote", label: t("filtersPanel.remote"), count: facets?.workplace.remote },
                  { value: "onsite", label: t("filtersPanel.onsite"), count: facets?.workplace.onsite },
                ]}
              />
            </Box>
            <CountryPicker
              label={t("filtersPanel.openTo")}
              values={draft.eligibleCountries ?? []}
              onChange={(values) => update({ eligibleCountries: values })}
              max={MAX_ELIGIBLE_COUNTRIES}
              counts={facets?.countries}
              placeholder={t("filtersPanel.openToPlaceholder")}
            />
            {caption(
              t("filtersPanel.openToNote") +
                (unknownReach > 0 && draft.includeUnknownReach !== true
                  ? ` ${t("filtersPanel.openToUnknown", { count: unknownReach })}`
                  : "")
            )}
            {switchRow(
              t("filtersPanel.worldwide"),
              draft.excludeWorldwide !== true,
              (checked) => update({ excludeWorldwide: !checked }),
              facets?.worldwide
            )}
            {switchRow(
              t("filtersPanel.unknownReach"),
              draft.includeUnknownReach === true,
              (checked) => update({ includeUnknownReach: checked }),
              facets?.reachUnknown
            )}
            <FilterTermInput
              label={t("filtersPanel.cityOrArea")}
              values={draft.locations ?? []}
              onChange={(values) => update({ locations: values })}
              suggestions={facets?.locations}
              commaAdds={false}
              placeholder={t("filtersPanel.cityOrAreaPlaceholder")}
            />
            {caption(t("filtersPanel.cityNote"))}
          </>
        );
      }
      case "pay":
        return (
          <>
            {field(
              "salary",
              t("filtersPanel.minimumSalary"),
              <SalaryAmountInput
                amount={draft.salaryMin}
                currency={salaryChoice.currency}
                period={salaryChoice.period}
                onCurrencyChange={(currency) => {
                  setSalaryChoice((current) => ({ ...current, currency }));
                  update({ salaryMin: undefined });
                }}
                onPeriodChange={(period) => {
                  setSalaryChoice((current) => ({ ...current, period }));
                  update({ salaryMin: undefined });
                }}
                onAmountChange={(amount, currency, period) => {
                  // Pin the default currency once an amount is in it, so a later default cannot change under it.
                  setSalaryChoice((current) => (current.currency ? current : { ...current, currency }));
                  update({ salaryMin: amount, salaryCurrency: currency, salaryPeriod: period });
                }}
                where={boardSearch?.where}
              />
            )}
            {switchRow(
              t("filtersPanel.salaryRequired"),
              draft.salaryRequired === true,
              (checked) => update({ salaryRequired: checked }),
              facets?.withSalary
            )}
            {caption(
              <>
                {t("filtersPanel.salaryNote")}{" "}
                <Link href={EXCHANGE_RATES_CREDIT.href} target="_blank" rel="noopener" underline="hover">
                  {text.t("salary.ratesCredit")}
                </Link>
              </>
            )}
          </>
        );
      case "company":
        return (
          <>
            <FilterTermInput
              label={t("filtersPanel.onlyCompanies")}
              values={draft.companies ?? []}
              onChange={(values) => update({ companies: values })}
              suggestions={facets?.companies}
              commaAdds={false}
            />
            <FilterTermInput
              label={t("filtersPanel.hideCompanies")}
              values={draft.excludeCompanies ?? []}
              onChange={(values) => update({ excludeCompanies: values })}
              suggestions={facets?.companies}
              commaAdds={false}
            />
            {caption(t("filtersPanel.companyNote"))}
          </>
        );
    }
  };

  return (
    <>
      <Box
        sx={{
          flex: "none",
          display: "flex",
          alignItems: "center",
          gap: 1,
          pl: 2,
          pr: 1,
          py: 1,
          minHeight: 52,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Typography
          ref={titleRef}
          id={titleId}
          tabIndex={-1}
          component="h2"
          variant="h6"
          sx={{ outline: "none" }}
        >
          {t("filtersPanel.title")}
        </Typography>
        <Typography
          component="span"
          variant="body2"
          aria-hidden
          sx={{
            color: "text.secondary",
            whiteSpace: "nowrap",
            opacity: settled ? 1 : 0.5,
            transition: `opacity ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
          }}
        >
          {shownTotal !== null && (
            <>
              {t.rich("filtersPanel.count", { count: shownTotal, num: monoNumber })}
              {/* A capped board says so under the count, so it never reads as the whole board. */}
              {newestOf !== undefined && (
                <Box component="span" sx={{ display: "block", typography: "caption", lineHeight: 1.3 }}>
                  {t.rich("filtersPanel.newestOf", { count: newestOf, num: dimNumber })}
                </Box>
              )}
            </>
          )}
        </Typography>
        {/* The count is announced once it settles. */}
        <Box role="status" sx={visuallyHiddenSx}>
          {settled
            ? newestOf !== undefined
              ? t("filtersPanel.matchingOfNewest", { count: total, newest: newestOf })
              : t("filtersPanel.matching", { count: total })
            : ""}
        </Box>
        <Button size="small" onClick={clearAll} disabled={activeCount === 0} sx={{ ml: "auto", flexShrink: 0 }}>
          {t("filtersPanel.clearAll")}
        </Button>
        <IconButton size="small" onClick={onClose} aria-label={t("filtersPanel.close")}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <Box
        ref={bodyRef}
        sx={[
          (bodyTheme: Theme) => ({
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            overscrollBehavior: "contain",
            display: "flex",
            flexDirection: "column",
            // The inputs inside, restyled for the panel: filled fields and chips on the accent's tint.
            "& .MuiOutlinedInput-root": {
              bgcolor: "background.default",
              borderRadius: `${bodyTheme.tokens.radius.md}px`,
              typography: "body2",
            },
            "& .MuiInputLabel-root:not(.MuiInputLabel-shrink)": { typography: "body2", color: "text.secondary" },
            "& .MuiAutocomplete-root .MuiChip-root": {
              borderRadius: `${bodyTheme.tokens.radius.pill}px`,
              bgcolor: bodyTheme.palette.primary.soft,
              border: 1,
              borderColor: bodyTheme.palette.primary.line,
              color: "text.primary",
              "& .MuiChip-deleteIcon": { color: "primary.text" },
            },
          }),
          thinScrollbarSx,
        ]}
      >
        {FILTER_GROUPS.map((group, index) => {
          const count = countGroupValues(draft, group.id);
          const marked = highlighted === group.id;
          return (
            <Box
              key={group.id}
              ref={(element: HTMLElement | null) => {
                if (element) groupRefs.current.set(group.id, element);
                else groupRefs.current.delete(group.id);
              }}
              data-highlighted={marked || undefined}
              sx={(groupTheme) => ({
                // The groups lie flat in the panel, a divider between them, not cards inside its border.
                borderTop: index > 0 ? 1 : 0,
                borderColor: "divider",
                "& > details": { border: 0, borderRadius: 0, bgcolor: "transparent" },
                "& > details > div": { px: 2, pb: 2 },
                "& > details > summary": {
                  px: 2,
                  py: 1.5,
                  borderRadius: 0,
                  "&:focus-visible": { outlineOffset: -2 },
                  // The heading a toolbar chip opened the panel at is marked for a moment.
                  bgcolor: marked ? groupTheme.palette.primary.soft : "transparent",
                  boxShadow: marked ? `inset 0 0 0 1px ${groupTheme.palette.primary.line}` : "none",
                  transition: `background-color ${groupTheme.tokens.motion.slow}ms ${groupTheme.tokens.motion.easing}, box-shadow ${groupTheme.tokens.motion.slow}ms ${groupTheme.tokens.motion.easing}`,
                  "@media (prefers-reduced-motion: reduce)": { transition: "none" },
                },
              })}
            >
              <InspectorGroup title={filterGroups(text).find((item) => item.id === group.id)?.label ?? group.label} count={count > 0 ? count : undefined} defaultOpen={openGroups.has(group.id)}>
                {renderGroup(group.id)}
              </InspectorGroup>
            </Box>
          );
        })}
      </Box>

      {sheet && (
        <Box sx={{ flex: "none", p: 2, borderTop: 1, borderColor: "divider" }}>
          <Button
            variant="contained"
            fullWidth
            onClick={() => {
              flush();
              onClose();
            }}
          >
            {settled ? t("filtersPanel.showJobs", { count: total }) : t("filtersPanel.showJobsPending")}
          </Button>
        </Box>
      )}
    </>
  );
}

/** A control a visitor cannot use: a lock, its tooltip, and a press opens the sign-up prompt for `feature`. */
function LockedRow({ label, feature }: { label: string; feature: LockedFeature }) {
  const { requestAccess } = useJobsAccess();
  return (
    <LockedTooltip feature={feature}>
      <ButtonBase
        onClick={() => requestAccess(feature)}
        aria-haspopup="dialog"
        sx={(theme) => ({
          alignSelf: "flex-start",
          gap: 1,
          px: 1.25,
          minHeight: 30,
          borderRadius: `${theme.tokens.radius.pill}px`,
          border: 1,
          borderColor: "divider",
          color: "text.secondary",
          typography: "body2",
          "&:hover": { color: "text.primary", borderColor: "text.secondary" },
          "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        })}
      >
        <LockIcon aria-hidden sx={(theme) => ({ fontSize: theme.typography.body2.fontSize })} />
        {label}
      </ButtonBase>
    </LockedTooltip>
  );
}
