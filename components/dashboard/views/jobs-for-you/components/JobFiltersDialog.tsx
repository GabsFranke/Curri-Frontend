"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  ButtonBase,
  Checkbox,
  Dialog,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  IconButton,
  InputAdornment,
  Link,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import LockIcon from "@mui/icons-material/Lock";
import SearchIcon from "@mui/icons-material/Search";
import { jobsPaperSx, thinScrollbarSx } from "@/components/jobs/JobsDialog";
import { toFeedFilterQuery } from "@/lib/jobs/feedUrlState";
import {
  DATE_POSTED_LABELS,
  DEFAULT_SALARY_CURRENCY,
  DEFAULT_SALARY_PERIOD,
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_LABELS,
  FILTER_CATEGORIES,
  FILTER_GROUPS,
  MAX_ELIGIBLE_COUNTRIES,
  MATCH_TIER_FILTERS,
  MATCH_TIER_FILTER_LABELS,
  MATCH_TIER_RANGES,
  SENIORITIES,
  SENIORITY_LABELS,
  activeCategories,
  clearCategory,
  countCategoryValues,
  describeFilters,
  getFilterCategory,
  normalizeFilters,
  searchFilterCategories,
  type FilterCategoryId,
} from "@/lib/jobs/jobFilters";
import { EXCHANGE_RATES_CREDIT } from "@/lib/jobs/jobUtils";
import type { DatePosted, FeedFacets, FeedView, JobSearchFilters, SalaryFilterPeriod } from "@/types/jobs.types";
import CountryPicker from "./CountryPicker";
import FilterPill, { CountBadge, useFocusAfterRemove } from "./FilterPill";
import FilterTermInput from "./FilterTermInput";
import { LockedTooltip } from "./LockedControls";
import SalaryAmountInput from "./SalaryAmountInput";
import { useJobsAccess, type LockedFeature } from "../context/JobsAccessContext";
import { useJobsData, type JobsSearch } from "../context/JobsDataContext";

/** Delay between the last staged change and the "Show N jobs" count request. */
export const RESULT_COUNT_DEBOUNCE_MS = 300;

const DATE_WINDOWS: DatePosted[] = ["day", "3days", "week", "2weeks", "month"];
const YEARS_OPTIONS = [0, 1, 2, 3, 4, 5, 7, 10];

type PaneId = "selected" | FilterCategoryId;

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

const listResetSx = { listStyle: "none", p: 0, m: 0 } as const;

const captionSx = { display: "block", color: "text.secondary", mt: 1 } as const;

export interface JobFiltersDialogProps {
  open: boolean;
  /** The applied filters; the dialog edits a staged copy taken when it opens. */
  filters: JobSearchFilters;
  /** Status view the counts are for. */
  view: FeedView;
  /** `GET feed/facets` of the view; counts are left out while unknown. */
  facets?: FeedFacets;
  /** Category shown when the dialog opens; "Selected filters" (or the list on phones) otherwise. */
  initialCategory?: FilterCategoryId;
  /** Receives the staged filters ("Show N jobs"); the dialog closes itself afterwards. */
  onApply: (filters: JobSearchFilters) => void;
  /** Closes without applying (staged changes are discarded). */
  onClose: () => void;
  /** The close transition ended (the content is gone). */
  onExited?: () => void;
  /** The public board's search: the result count and the salary options are for it. */
  boardSearch?: JobsSearch;
}

/** Viewports this short get the full screen dialog too (e.g. a phone in landscape). */
export const SHORT_VIEWPORT_QUERY = "(max-height:500px)";

/**
 * Filters dialog modelled on hiring.cafe (D1, D8): a "Search filters" input
 * that narrows the category list, a grouped category nav with value counts
 * (plus "Selected filters", an overview of every value with its own x and a
 * per-category Clear), the chosen category's controls, and a footer with
 * "Clear all" and "Show N jobs". Changes are staged and applied only by "Show
 * N jobs". The paper is the jobs dialogs' one (`jobsPaperSx`). Below `sm` it
 * is full screen and the nav and the category are two steps; a short
 * viewport (landscape phone) is full screen with both panes.
 */
export default function JobFiltersDialog({ open, onClose, onExited, ...props }: JobFiltersDialogProps) {
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("sm"));
  const short = useMediaQuery(SHORT_VIEWPORT_QUERY);
  const fullScreen = narrow || short;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={fullScreen}
      maxWidth={false}
      slotProps={{
        transition: { onExited },
        paper: {
          sx: {
            ...jobsPaperSx,
            ...(fullScreen && { border: 0, borderRadius: 0 }),
            width: fullScreen ? undefined : 860,
            maxWidth: fullScreen ? undefined : "calc(100% - 32px)",
            // The body takes what the header and footer leave (flex: 1).
            height: fullScreen ? undefined : "min(760px, calc(100% - 64px))",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          },
        },
      }}
    >
      {/* Mounted while the dialog is: every opening stages a fresh copy. */}
      <FiltersContent {...props} open={open} onClose={onClose} twoStep={narrow} />
    </Dialog>
  );
}

interface ResultCount {
  /** Null while unknown. */
  count: number | null;
  /** The last count request failed (the filters still apply). */
  failed: boolean;
}

/**
 * Total of the feed for the staged filters (debounced, stale answers
 * ignored), from the jobs data context, within the board's `search` when
 * there is one. Nothing is asked once the dialog is closing, and a pending
 * request is dropped.
 */
function useResultCount(
  view: FeedView,
  filters: JobSearchFilters,
  active: boolean,
  { q, where }: JobsSearch = {}
): ResultCount {
  const { getFeed } = useJobsData();
  const [result, setResult] = useState<ResultCount>({ count: null, failed: false });
  const queryKey = JSON.stringify({ ...toFeedFilterQuery(filters), ...(q ? { q } : {}), ...(where ? { where } : {}) });

  useEffect(() => {
    if (!active) return;
    let current = true;
    setResult({ count: null, failed: false });
    const timer = setTimeout(() => {
      getFeed({ view, ...JSON.parse(queryKey), limit: 1 })
        .then((response) => {
          if (current) setResult({ count: response.total, failed: false });
        })
        .catch(() => {
          if (current) setResult({ count: null, failed: true });
        });
    }, RESULT_COUNT_DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [view, queryKey, active, getFeed]);

  return result;
}

function resultsLabel(count: number | null): string {
  if (count === null) return "Show jobs";
  return `Show ${count.toLocaleString("en-US")} ${count === 1 ? "job" : "jobs"}`;
}

interface NavItemProps {
  buttonRef?: (button: HTMLButtonElement | null) => void;
  label: string;
  count: number;
  strong?: boolean;
  selected: boolean;
  showChevron: boolean;
  /**
   * The feature of a category a visitor cannot use: a lock instead of the
   * chevron, its tooltip, and `onClick` opens the sign-up prompt.
   */
  lockedFeature?: LockedFeature;
  onClick: () => void;
}

function NavItem({
  buttonRef,
  label,
  count,
  strong = false,
  selected,
  showChevron,
  lockedFeature,
  onClick,
}: NavItemProps) {
  const locked = lockedFeature !== undefined;
  const button = (
    <ButtonBase
      ref={buttonRef}
      onClick={onClick}
      aria-haspopup={locked ? "dialog" : undefined}
      aria-current={selected ? "true" : undefined}
      aria-label={count > 0 ? `${label}, ${count} active` : undefined}
      sx={(theme) => ({
        width: "calc(100% - 16px)",
        mx: 1,
        px: 1.25,
        py: 1,
        borderRadius: 1.5,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1,
        textAlign: "left",
        typography: "body2",
        fontWeight: selected || strong ? 700 : 400,
        color: selected ? "primary.main" : "text.primary",
        bgcolor: selected ? alpha(theme.palette.primary.main, 0.1) : "transparent",
        boxShadow: selected ? `inset 3px 0 0 0 ${theme.palette.primary.main}` : "none",
        "&:hover": { bgcolor: selected ? alpha(theme.palette.primary.main, 0.14) : "action.hover" },
        "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 },
      })}
    >
      <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {label}
      </Box>
      <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.5, flexShrink: 0 }}>
        {count > 0 && <CountBadge count={count} strong={strong} />}
        {locked ? (
          <LockIcon aria-hidden sx={{ fontSize: 16, color: "text.secondary" }} />
        ) : (
          showChevron && <ChevronRightIcon fontSize="small" sx={{ color: "text.secondary" }} />
        )}
      </Box>
    </ButtonBase>
  );
  return locked ? <LockedTooltip feature={lockedFeature}>{button}</LockedTooltip> : button;
}

const optionLabelSx = { mr: 0, width: "100%", "& .MuiFormControlLabel-label": { flex: 1 } } as const;

interface OptionProps {
  label: string;
  /** Jobs with this value (facets); shown on the right and read as "<label>, N jobs". */
  count?: number;
}

/** The option's input name: the visible label plus its job count, when known. */
const countedName = (label: string, count: number | undefined) =>
  count === undefined ? undefined : `${label}, ${count} ${count === 1 ? "job" : "jobs"}`;

function OptionLabel({ label, count }: OptionProps) {
  return (
    <Box component="span" sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 2 }}>
      <span>{label}</span>
      {count !== undefined && (
        <Box component="span" aria-hidden sx={{ color: "text.secondary", typography: "caption" }}>
          {count.toLocaleString("en-US")}
        </Box>
      )}
    </Box>
  );
}

function CheckboxOption({
  label,
  count,
  checked,
  onChange,
}: OptionProps & { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <FormControlLabel
      sx={optionLabelSx}
      control={
        <Checkbox
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          slotProps={{ input: { "aria-label": countedName(label, count) } }}
        />
      }
      label={<OptionLabel label={label} count={count} />}
    />
  );
}

/** A checkbox a visitor cannot use: a lock in its place, its tooltip, and a press opens the prompt for `feature`. */
function LockedOption({ label, feature }: { label: string; feature: LockedFeature }) {
  const { requestAccess } = useJobsAccess();
  return (
    <LockedTooltip feature={feature}>
      <ButtonBase
        onClick={() => requestAccess(feature)}
        aria-haspopup="dialog"
        sx={{ justifyContent: "flex-start", gap: 0, borderRadius: 1, textAlign: "left", typography: "body1" }}
      >
        {/* The checkbox's box: 24 px plus its 9 px padding. */}
        <Box component="span" sx={{ display: "inline-flex", p: "11px", color: "text.secondary" }}>
          <LockIcon aria-hidden sx={{ fontSize: 20 }} />
        </Box>
        {label}
      </ButtonBase>
    </LockedTooltip>
  );
}

/** A radio of the surrounding `RadioGroup`. */
function RadioOption({ value, label, count }: OptionProps & { value: string }) {
  return (
    <FormControlLabel
      value={value}
      sx={optionLabelSx}
      control={<Radio slotProps={{ input: { "aria-label": countedName(label, count) } }} />}
      label={<OptionLabel label={label} count={count} />}
    />
  );
}

/** Adds or removes `value`, keeping the allowed order. */
function toggle<T extends string>(allowed: readonly T[], list: readonly T[] | undefined, value: T, on: boolean): T[] {
  const set = new Set(list ?? []);
  if (on) set.add(value);
  else set.delete(value);
  return allowed.filter((item) => set.has(item));
}

interface FiltersContentProps extends Omit<JobFiltersDialogProps, "onExited"> {
  /** Nav and category are two steps (below `sm`). */
  twoStep: boolean;
}

function FiltersContent({
  open,
  filters,
  view,
  facets,
  initialCategory,
  onApply,
  onClose,
  twoStep,
  boardSearch,
}: FiltersContentProps) {
  const { guest, requestAccess } = useJobsAccess();
  const [staged, setStaged] = useState<JobSearchFilters>(() => normalizeFilters(filters));
  /**
   * The salary currency and period chosen in the Salary section; they outlive
   * a cleared amount and switching categories. A null currency becomes the
   * user's default one (`salary-options`).
   */
  const [salaryChoice, setSalaryChoice] = useState<{ currency: string | null; period: SalaryFilterPeriod }>(() => ({
    currency: staged.salaryMin !== undefined ? (staged.salaryCurrency ?? DEFAULT_SALARY_CURRENCY) : null,
    period: staged.salaryPeriod ?? DEFAULT_SALARY_PERIOD,
  }));
  const [pane, setPane] = useState<PaneId>(initialCategory ?? "selected");
  const [step, setStep] = useState<"nav" | "detail">(initialCategory ? "detail" : "nav");
  const [search, setSearch] = useState("");
  const idPrefix = useId();
  const paneTitleId = `${idPrefix}-pane`;
  const paneHeadingRef = useRef<HTMLHeadingElement>(null);
  const navButtonsRef = useRef(new Map<PaneId, HTMLButtonElement>());
  /** Where focus goes after the next step change (two steps only: the old step unmounts). */
  const stepFocusRef = useRef<(() => HTMLElement | null | undefined) | null>(null);

  const { count, failed: countFailed } = useResultCount(view, staged, open, boardSearch);
  const chips = useMemo(() => describeFilters(staged), [staged]);
  // A removed value or cleared category unmounts the focused control: focus a
  // neighbouring value instead, else the category heading.
  const markRemoval = useFocusAfterRemove(JSON.stringify(staged), () => paneHeadingRef.current);
  const matching = useMemo(() => searchFilterCategories(search), [search]);
  const matchingIds = useMemo(() => new Set(matching.map((category) => category.id)), [matching]);
  const active = useMemo(() => activeCategories(staged), [staged]);

  const showNav = !twoStep || step === "nav";
  const showDetail = !twoStep || step === "detail";

  useEffect(() => {
    const target = stepFocusRef.current;
    stepFocusRef.current = null;
    target?.()?.focus();
  }, [step]);

  const navButtonRef = (id: PaneId) => (button: HTMLButtonElement | null) => {
    if (button) navButtonsRef.current.set(id, button);
    else navButtonsRef.current.delete(id);
  };

  /** Merges a patch and normalizes (empty lists and false flags are dropped). */
  const update = (patch: Partial<JobSearchFilters>) => setStaged((current) => normalizeFilters({ ...current, ...patch }));

  const openPane = (id: PaneId) => {
    setPane(id);
    if (twoStep && step === "nav") stepFocusRef.current = () => paneHeadingRef.current;
    setStep("detail");
  };

  const backToNav = () => {
    stepFocusRef.current = () => navButtonsRef.current.get(pane);
    setStep("nav");
  };

  /** Clears a category; focus moves off the control that disappears. */
  const clear = (event: React.MouseEvent<HTMLElement>, id: FilterCategoryId) => {
    markRemoval(event.currentTarget);
    setStaged(clearCategory(staged, id));
  };

  const apply = () => {
    onApply(normalizeFilters(staged));
    onClose();
  };

  const paneTitle = pane === "selected" ? "Selected filters" : getFilterCategory(pane).label;
  const paneCount = pane === "selected" ? 0 : countCategoryValues(staged, pane);

  const renderSelected = () => {
    if (chips.length === 0) {
      return (
        <Typography variant="body2" color="text.secondary">
          No filters selected yet. Pick a category to add some.
        </Typography>
      );
    }
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
        {active.map((id) => {
          const category = getFilterCategory(id);
          return (
            <Box key={id} component="section" aria-label={category.label}>
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
                <ButtonBase
                  onClick={() => openPane(id)}
                  sx={{
                    typography: "overline",
                    fontWeight: 700,
                    lineHeight: 1.5,
                    color: "text.secondary",
                    borderRadius: 0.5,
                    "&:hover": { color: "primary.main" },
                    "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
                  }}
                >
                  {category.label}
                </ButtonBase>
                <Button
                  size="small"
                  color="inherit"
                  onClick={(event) => clear(event, id)}
                  aria-label={`Clear ${category.label}`}
                >
                  Clear
                </Button>
              </Box>
              <Box component="ul" sx={{ ...listResetSx, display: "flex", flexWrap: "wrap", gap: 0.75, mt: 0.5 }}>
                {chips
                  .filter((chip) => chip.category === id)
                  .map((chip) => (
                    <Box component="li" key={chip.key} sx={{ maxWidth: "100%" }}>
                      <FilterPill
                        label={chip.label}
                        onRemove={(event) => {
                          markRemoval(event.currentTarget);
                          setStaged(chip.remove());
                        }}
                      />
                    </Box>
                  ))}
              </Box>
            </Box>
          );
        })}
      </Box>
    );
  };

  const renderCategory = (id: FilterCategoryId) => {
    switch (id) {
      case "datePosted":
        return (
          <>
            <RadioGroup
              aria-labelledby={paneTitleId}
              value={staged.datePosted ?? "default"}
              onChange={(event) =>
                update({ datePosted: event.target.value === "default" ? undefined : (event.target.value as DatePosted) })
              }
            >
              {DATE_WINDOWS.map((value) => (
                <RadioOption key={value} value={value} label={DATE_POSTED_LABELS[value]} />
              ))}
              <RadioOption value="default" label="Last 2 months (default)" />
              <RadioOption value="any" label={DATE_POSTED_LABELS.any} />
            </RadioGroup>
            <Typography variant="caption" sx={captionSx}>
              {view === "all"
                ? "A time window leaves out jobs without a posted date."
                : "The Saved, Applied and Hidden tabs show jobs of any age by default. " +
                  "A time window leaves out jobs without a posted date."}
            </Typography>
          </>
        );
      case "exclude":
        return (
          <>
            <FormGroup>
              <CheckboxOption
                label="Hide jobs that may be closed"
                checked={staged.hideStale === true}
                onChange={(checked) => update({ hideStale: checked })}
              />
              {guest ? (
                // A visitor has no viewed or applied jobs to hide.
                <>
                  <LockedOption label="Hide jobs I've viewed" feature="viewed" />
                  <LockedOption label="Hide jobs I've applied to" feature="applied" />
                </>
              ) : (
                <>
                  <CheckboxOption
                    label="Hide jobs I've viewed"
                    checked={staged.hideViewed === true}
                    onChange={(checked) => update({ hideViewed: checked })}
                  />
                  <CheckboxOption
                    label="Hide jobs I've applied to"
                    checked={staged.hideApplied === true}
                    onChange={(checked) => update({ hideApplied: checked })}
                  />
                </>
              )}
            </FormGroup>
            {!guest && (
              <Typography variant="caption" sx={captionSx}>
                Hiding viewed and applied jobs applies to the All tab.
              </Typography>
            )}
          </>
        );
      case "matchScore":
        return (
          <FormGroup>
            {MATCH_TIER_FILTERS.map((tier) => (
              <CheckboxOption
                key={tier}
                label={
                  tier === "unscored"
                    ? MATCH_TIER_FILTER_LABELS[tier]
                    : `${MATCH_TIER_FILTER_LABELS[tier]} (${MATCH_TIER_RANGES[tier]})`
                }
                count={facets?.matchTiers[tier]}
                checked={staged.matchTiers?.includes(tier) ?? false}
                onChange={(checked) => update({ matchTiers: toggle(MATCH_TIER_FILTERS, staged.matchTiers, tier, checked) })}
              />
            ))}
          </FormGroup>
        );
      case "jobTitle":
        return (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <FilterTermInput
              label="Title includes any of"
              values={staged.titleIncludes ?? []}
              onChange={(values) => update({ titleIncludes: values })}
              placeholder="e.g. Frontend, React"
            />
            <FilterTermInput
              label="Title excludes"
              values={staged.titleExcludes ?? []}
              onChange={(values) => update({ titleExcludes: values })}
              placeholder="e.g. Senior, Lead"
            />
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Press Enter or type a comma to add a term. Whole words, any case: &quot;Java&quot; does not match
              &quot;JavaScript&quot;.
            </Typography>
          </Box>
        );
      case "keywords":
        return (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <FilterTermInput
              label="Mentions any of"
              values={staged.keywordIncludes ?? []}
              onChange={(values) => update({ keywordIncludes: values })}
              placeholder="e.g. TypeScript, GraphQL"
            />
            <FilterTermInput
              label="Doesn't mention"
              values={staged.keywordExcludes ?? []}
              onChange={(values) => update({ keywordExcludes: values })}
              placeholder="e.g. PHP, .NET"
            />
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Searches the job title and description. Press Enter or type a comma to add a term. Whole words, any
              case: &quot;Java&quot; does not match &quot;JavaScript&quot;.
            </Typography>
          </Box>
        );
      case "experience": {
        const years = staged.maxYearsExperience;
        // A value from the URL that is not offered is kept as an option.
        const yearOptions =
          years === undefined || YEARS_OPTIONS.includes(years)
            ? YEARS_OPTIONS
            : [...YEARS_OPTIONS, years].sort((a, b) => a - b);
        return (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <Box>
              <Typography variant="subtitle2" component="h4" id={`${idPrefix}-seniority`}>
                Seniority
              </Typography>
              <FormGroup aria-labelledby={`${idPrefix}-seniority`}>
                {SENIORITIES.map((level) => (
                  <CheckboxOption
                    key={level}
                    label={SENIORITY_LABELS[level]}
                    count={facets?.seniorities[level]}
                    checked={staged.seniorities?.includes(level) ?? false}
                    onChange={(checked) => update({ seniorities: toggle(SENIORITIES, staged.seniorities, level, checked) })}
                  />
                ))}
              </FormGroup>
              <Typography variant="caption" sx={captionSx}>
                Based on the job title.
              </Typography>
            </Box>
            <Box>
              <TextField
                select
                size="small"
                label="Years of experience required"
                value={years === undefined ? "any" : String(years)}
                onChange={(event) =>
                  update({ maxYearsExperience: event.target.value === "any" ? undefined : Number(event.target.value) })
                }
                slotProps={{ select: { MenuProps: { slotProps: { paper: { sx: jobsPaperSx } } } } }}
                sx={{ minWidth: 260 }}
              >
                <MenuItem value="any">Any</MenuItem>
                {yearOptions.map((value) => (
                  <MenuItem key={value} value={String(value)}>
                    {value === 0 ? "No experience required" : `Up to ${value} ${value === 1 ? "year" : "years"}`}
                  </MenuItem>
                ))}
              </TextField>
              <Typography variant="caption" sx={captionSx}>
                Jobs that don&apos;t say how many years they require are kept.
              </Typography>
            </Box>
          </Box>
        );
      }
      case "jobType":
        return (
          <FormGroup>
            {EMPLOYMENT_TYPES.map((type) => (
              <CheckboxOption
                key={type}
                label={EMPLOYMENT_TYPE_LABELS[type]}
                count={facets?.employmentTypes[type]}
                checked={staged.employmentTypes?.includes(type) ?? false}
                onChange={(checked) =>
                  update({ employmentTypes: toggle(EMPLOYMENT_TYPES, staged.employmentTypes, type, checked) })
                }
              />
            ))}
          </FormGroup>
        );
      case "workplace":
        return (
          <RadioGroup
            aria-labelledby={paneTitleId}
            value={staged.remote === undefined ? "any" : staged.remote ? "remote" : "onsite"}
            onChange={(event) =>
              update({ remote: event.target.value === "any" ? undefined : event.target.value === "remote" })
            }
          >
            <RadioOption value="any" label="Any" count={facets?.total} />
            <RadioOption value="remote" label="Remote" count={facets?.workplace.remote} />
            <RadioOption value="onsite" label="On-site" count={facets?.workplace.onsite} />
          </RadioGroup>
        );
      case "location": {
        const unknownReach = facets?.reachUnknown ?? 0;
        return (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <Box>
              <CountryPicker
                label="Open to candidates in"
                values={staged.eligibleCountries ?? []}
                onChange={(values) => update({ eligibleCountries: values })}
                max={MAX_ELIGIBLE_COUNTRIES}
                counts={facets?.countries}
                placeholder="e.g. Argentina"
              />
              <Typography variant="caption" sx={captionSx}>
                Remote jobs open to candidates in these countries, and on-site jobs located there.
                {unknownReach > 0 &&
                  ` ${unknownReach.toLocaleString("en-US")} remote ${
                    unknownReach === 1 ? "job doesn't say who can apply and is" : "jobs don't say who can apply and are"
                  } left out once you choose a country.`}
              </Typography>
            </Box>
            <CheckboxOption
              label="Include jobs open worldwide"
              count={facets?.worldwide}
              checked={staged.excludeWorldwide !== true}
              onChange={(checked) => update({ excludeWorldwide: !checked })}
            />
            <Box>
              <FilterTermInput
                label="City or area"
                values={staged.locations ?? []}
                onChange={(values) => update({ locations: values })}
                suggestions={facets?.locations}
                commaAdds={false}
                placeholder="e.g. Berlin, Germany"
              />
              <Typography variant="caption" sx={captionSx}>
                Pick a suggestion or type a place and press Enter. Matches whole words of the job&apos;s location.
              </Typography>
            </Box>
          </Box>
        );
      }
      case "salary":
        return (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Box role="group" aria-labelledby={`${idPrefix}-salary`}>
              <Typography variant="subtitle2" component="h4" id={`${idPrefix}-salary`} sx={{ mb: 1.5 }}>
                Minimum salary
              </Typography>
              <SalaryAmountInput
                amount={staged.salaryMin}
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
            </Box>
            <CheckboxOption
              label="Only jobs that list a salary"
              count={facets?.withSalary}
              checked={staged.salaryRequired === true}
              onChange={(checked) => update({ salaryRequired: checked })}
            />
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Salaries in other currencies are converted with daily exchange rates.{" "}
              <Link href={EXCHANGE_RATES_CREDIT.href} target="_blank" rel="noopener" underline="hover">
                {EXCHANGE_RATES_CREDIT.label}
              </Link>
            </Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              A minimum keeps jobs that don&apos;t list a salary, or list one that can&apos;t be converted, unless you
              also choose Only jobs that list a salary.
            </Typography>
          </Box>
        );
      case "company":
        return (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <FilterTermInput
              label="Only these companies"
              values={staged.companies ?? []}
              onChange={(values) => update({ companies: values })}
              suggestions={facets?.companies}
              commaAdds={false}
            />
            <FilterTermInput
              label="Hide these companies"
              values={staged.excludeCompanies ?? []}
              onChange={(values) => update({ excludeCompanies: values })}
              suggestions={facets?.companies}
              commaAdds={false}
            />
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Pick a suggestion or type a name and press Enter.
            </Typography>
          </Box>
        );
    }
  };

  return (
    <>
      <DialogTitle sx={visuallyHiddenSx}>Filters</DialogTitle>

      {/* Header: the search narrows the category list. */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          px: { xs: 1.5, sm: 2 },
          py: 1.25,
          borderBottom: 1,
          borderColor: "divider",
          flexShrink: 0,
        }}
      >
        <TextField
          size="small"
          fullWidth
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            if (twoStep) setStep("nav");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && matching.length > 0) {
              event.preventDefault();
              openPane(matching[0].id);
            }
          }}
          placeholder="Search filters"
          slotProps={{
            htmlInput: { "aria-label": "Search filters" },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
              sx: { borderRadius: 999, bgcolor: "action.hover" },
            },
          }}
        />
        <IconButton onClick={onClose} aria-label="Close filters">
          <CloseIcon />
        </IconButton>
      </Box>

      {/* Body: category nav and the chosen category. */}
      <Box
        sx={{
          display: "flex",
          flex: 1,
          minHeight: 0,
        }}
      >
        {showNav && (
          <Box
            component="nav"
            aria-label="Filter categories"
            sx={[
              {
                width: twoStep ? "100%" : 240,
                flexShrink: 0,
                borderRight: twoStep ? 0 : 1,
                borderColor: "divider",
                bgcolor: "action.hover",
                overflowY: "auto",
                overscrollBehavior: "contain",
                py: 1,
              },
              thinScrollbarSx,
            ]}
          >
            <Box component="ul" sx={listResetSx}>
              <li>
                <NavItem
                  buttonRef={navButtonRef("selected")}
                  label="Selected filters"
                  count={active.length}
                  strong
                  selected={pane === "selected" && showDetail}
                  showChevron={twoStep}
                  onClick={() => openPane("selected")}
                />
              </li>
            </Box>
            {FILTER_GROUPS.map((group) => {
              const categories = FILTER_CATEGORIES.filter(
                (category) => category.group === group.id && matchingIds.has(category.id)
              );
              if (categories.length === 0) return null;
              const groupId = `${idPrefix}-group-${group.id}`;
              return (
                <Box key={group.id}>
                  <Typography
                    id={groupId}
                    variant="overline"
                    component="p"
                    sx={{
                      display: "block",
                      px: 2,
                      pt: 2,
                      pb: 0.5,
                      lineHeight: 1.5,
                      fontWeight: 700,
                      color: "text.secondary",
                    }}
                  >
                    {group.label}
                  </Typography>
                  <Box component="ul" aria-labelledby={groupId} sx={listResetSx}>
                    {categories.map((category) => {
                      // A visitor has no match scores: the category opens the sign-up prompt.
                      const locked = guest && category.id === "matchScore";
                      return (
                        <li key={category.id}>
                          <NavItem
                            buttonRef={navButtonRef(category.id)}
                            label={category.label}
                            count={countCategoryValues(staged, category.id)}
                            selected={pane === category.id && showDetail}
                            showChevron={twoStep}
                            lockedFeature={locked ? "match" : undefined}
                            onClick={() => (locked ? requestAccess("match") : openPane(category.id))}
                          />
                        </li>
                      );
                    })}
                  </Box>
                </Box>
              );
            })}
            {matching.length === 0 && (
              <Typography variant="body2" color="text.secondary" sx={{ px: 2, pt: 2 }}>
                {`No filters match "${search.trim()}".`}
              </Typography>
            )}
          </Box>
        )}

        {showDetail && (
          <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                px: 2,
                py: 1,
                minHeight: 52,
                borderBottom: 1,
                borderColor: "divider",
                flexShrink: 0,
              }}
            >
              {twoStep && (
                <IconButton edge="start" onClick={backToNav} aria-label="Back to filter categories">
                  <ArrowBackIcon />
                </IconButton>
              )}
              <Typography
                ref={paneHeadingRef}
                id={paneTitleId}
                tabIndex={-1}
                variant="subtitle2"
                component="h3"
                sx={{ fontWeight: 700, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" } }}
                noWrap
              >
                {paneTitle}
              </Typography>
              {pane !== "selected" && paneCount > 0 && (
                <Button
                  size="small"
                  color="inherit"
                  onClick={(event) => clear(event, pane)}
                  aria-label={`Clear ${paneTitle}`}
                  sx={{ ml: "auto" }}
                >
                  Clear
                </Button>
              )}
            </Box>
            <Box
              role="region"
              aria-labelledby={paneTitleId}
              sx={[{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", p: 2 }, thinScrollbarSx]}
            >
              {pane === "selected" ? renderSelected() : renderCategory(pane)}
            </Box>
          </Box>
        )}
      </Box>

      {/* Footer: Clear all and Show N jobs (Selected filters lists every value). */}
      <Box
        sx={{
          borderTop: 1,
          borderColor: "divider",
          px: { xs: 2, sm: 3 },
          py: 1.5,
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 1,
          flexShrink: 0,
        }}
      >
        {/* The count is announced; a failed one shows (Show jobs still applies the filters). */}
        <Box role="status" sx={{ mr: "auto" }}>
          {countFailed ? (
            <Typography variant="caption" color="text.secondary">
              Could not count jobs
            </Typography>
          ) : (
            <Box component="span" sx={visuallyHiddenSx}>
              {count === null ? "" : `${count} matching ${count === 1 ? "job" : "jobs"}`}
            </Box>
          )}
        </Box>
        <Button
          onClick={(event) => {
            markRemoval(event.currentTarget);
            setStaged({});
          }}
          disabled={chips.length === 0}
          sx={{ flexShrink: 0 }}
        >
          Clear all
        </Button>
        <Button variant="contained" onClick={apply} sx={{ flex: { xs: 1, sm: "none" }, minWidth: { sm: 150 } }}>
          {resultsLabel(count)}
        </Button>
      </Box>
    </>
  );
}
