"use client";

import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Collapse from "@mui/material/Collapse";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import { useTheme } from "@mui/material/styles";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import FilterPill from "@/components/dashboard/views/jobs-for-you/components/FilterPill";
import Toolbar from "@/components/ui/Toolbar";
import ViewMenu, { ToggleChip, ViewSection } from "@/components/ui/ViewMenu";
import { useTemplateStylesInUse } from "@/hooks/useTemplates";
import { usePrefersReducedMotion } from "@/lib/motion";
import { useTemplateGalleryStore, type TemplateGroupBy, type TemplateSort } from "@/store/templateGalleryStore";
import { NO_FILTERS, filterCount, type TemplateFilters } from "./templateGalleryUtils";

type SortField = "date" | "name";

/** The sort fields of the View menu and the orders of each; `label` is the key of its message. */
const SORT_FIELDS: readonly {
  field: SortField;
  label: "dateAdded" | "name";
  orders: readonly { sort: TemplateSort; label: "newest" | "oldest" | "nameAsc" | "nameDesc" }[];
}[] = [
  {
    field: "date",
    label: "dateAdded",
    orders: [
      { sort: "newest", label: "newest" },
      { sort: "oldest", label: "oldest" },
    ],
  },
  {
    field: "name",
    label: "name",
    orders: [
      { sort: "name_asc", label: "nameAsc" },
      { sort: "name_desc", label: "nameDesc" },
    ],
  },
];

const GROUP_BY_OPTIONS: readonly { value: TemplateGroupBy; label: "styles" | "photo" | "none" }[] = [
  { value: "styles", label: "styles" },
  { value: "photo", label: "photo" },
  { value: "none", label: "none" },
];

const fieldOf = (sort: TemplateSort) => SORT_FIELDS.find((item) => item.orders.some((order) => order.sort === sort)) ?? SORT_FIELDS[0];

interface TemplateGalleryToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  /** The pressed chip: All or Yours; nothing for a view that is neither (All templates, a style, a photo group). */
  chip: string;
  onChipChange: (value: string) => void;
  filters: TemplateFilters;
  onFiltersChange: (filters: TemplateFilters) => void;
}

/**
 * The gallery's toolbar, the CVs page's: search and the All and Yours chips, then one View
 * menu (sort, its order, group by, Has a photo spot, Styles) with a count badge
 * and Clear filters while any filter is on. Active filters show below as pills
 * that remove them one by one.
 */
export default function TemplateGalleryToolbar({
  query,
  onQueryChange,
  chip,
  onChipChange,
  filters,
  onFiltersChange,
}: TemplateGalleryToolbarProps) {
  const t = useTranslations("cv.templateToolbar");
  const sort = useTemplateGalleryStore((state) => state.sort);
  const groupBy = useTemplateGalleryStore((state) => state.groupBy);
  const setSort = useTemplateGalleryStore((state) => state.setSort);
  const setGroupBy = useTemplateGalleryStore((state) => state.setGroupBy);
  const { styles } = useTemplateStylesInUse();
  const theme = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const activeCount = filterCount(filters);
  const sortField = fieldOf(sort);
  const toggleStyle = (id: string) =>
    onFiltersChange({
      ...filters,
      styleIds: filters.styleIds.includes(id) ? filters.styleIds.filter((item) => item !== id) : [...filters.styleIds, id],
    });
  const nameOf = (id: string) => styles.find((style) => style.id === id)?.name ?? id;

  return (
    <Box>
      <Toolbar
        search={{
          value: query,
          onChange: onQueryChange,
          placeholder: t("searchPlaceholder"),
          label: t("searchPlaceholder"),
          onClear: () => onQueryChange(""),
        }}
        filters={{
          label: t("group"),
          options: [
            { value: "all", label: t("all") },
            { value: "yours", label: t("yours") },
          ],
          value: chip,
          onChange: onChipChange,
        }}
      >
        <ViewMenu activeCount={activeCount} onClear={() => onFiltersChange(NO_FILTERS)}>
          <ViewSection title={t("sortBy")}>
            {SORT_FIELDS.map((item) => (
              <ToggleChip
                key={item.field}
                label={t(`sortFields.${item.label}`)}
                selected={item.field === sortField.field}
                // A new sort starts in its natural direction: newest, A to Z.
                onClick={() => item.field !== sortField.field && setSort(item.orders[0].sort)}
              />
            ))}
          </ViewSection>
          <ViewSection title={t("order")}>
            {sortField.orders.map((order) => (
              <ToggleChip key={order.sort} label={t(`sortOrders.${order.label}`)} selected={order.sort === sort} onClick={() => setSort(order.sort)} />
            ))}
          </ViewSection>
          <ViewSection title={t("groupBy")}>
            {GROUP_BY_OPTIONS.map((option) => (
              <ToggleChip key={option.value} label={t(`groupOptions.${option.label}`)} selected={option.value === groupBy} onClick={() => setGroupBy(option.value)} />
            ))}
          </ViewSection>
          <Divider />
          <FormControlLabel
            control={<Switch checked={filters.photo} onChange={() => onFiltersChange({ ...filters, photo: !filters.photo })} />}
            label={t("hasPhotoSpot")}
            sx={{ m: 0, justifyContent: "space-between" }}
            labelPlacement="start"
          />
          <ViewSection title={t("stylesSection")}>
            {styles.length > 0 ? (
              styles.map((style) => (
                <ToggleChip
                  key={style.id}
                  label={t("styleCount", { name: style.name, count: style.count })}
                  selected={filters.styleIds.includes(style.id)}
                  onClick={() => toggleStyle(style.id)}
                />
              ))
            ) : (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("noStyles")}
              </Typography>
            )}
          </ViewSection>
        </ViewMenu>
      </Toolbar>

      <Collapse in={activeCount > 0} unmountOnExit timeout={reducedMotion ? 0 : theme.tokens.motion.base}>
        <Box
          component="ul"
          aria-label={t("activeFilters")}
          sx={{ listStyle: "none", m: 0, p: 0, pt: 1.5, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}
        >
          {filters.photo && (
            <li>
              <FilterPill label={t("hasPhotoSpot")} removeLabel={t("removeFilter", { label: t("hasPhotoSpot") })} onRemove={() => onFiltersChange({ ...filters, photo: false })} />
            </li>
          )}
          {filters.styleIds.map((id) => (
            <li key={`style:${id}`}>
              <FilterPill label={t("styleFilter", { name: nameOf(id) })} removeLabel={t("removeStyle", { name: nameOf(id) })} onRemove={() => toggleStyle(id)} />
            </li>
          ))}
          <li>
            <Button size="small" onClick={() => onFiltersChange(NO_FILTERS)}>
              {t("clearAll")}
            </Button>
          </li>
        </Box>
      </Collapse>
    </Box>
  );
}
