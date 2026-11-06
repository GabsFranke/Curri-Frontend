"use client";

import React from "react";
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
import { useTemplateStylesInUse, type TemplateGroup } from "@/hooks/useTemplates";
import { usePrefersReducedMotion } from "@/lib/motion";
import { useTemplateGalleryStore, type TemplateGroupBy, type TemplateSort } from "@/store/templateGalleryStore";
import { NO_FILTERS, filterCount, type TemplateFilters } from "./templateGalleryUtils";

type SortField = "date" | "name";

const SORT_FIELDS: readonly { field: SortField; label: string; orders: readonly { sort: TemplateSort; label: string }[] }[] = [
  {
    field: "date",
    label: "Date added",
    orders: [
      { sort: "newest", label: "Newest first" },
      { sort: "oldest", label: "Oldest first" },
    ],
  },
  {
    field: "name",
    label: "Name",
    orders: [
      { sort: "name_asc", label: "A to Z" },
      { sort: "name_desc", label: "Z to A" },
    ],
  },
];

const GROUP_BY_OPTIONS: readonly { value: TemplateGroupBy; label: string }[] = [
  { value: "groups", label: "Groups" },
  { value: "none", label: "None" },
];

const fieldOf = (sort: TemplateSort) => SORT_FIELDS.find((item) => item.orders.some((order) => order.sort === sort)) ?? SORT_FIELDS[0];

interface TemplateGalleryToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  /** The pressed chip: All, Yours or a group's id; nothing for a view that is none of them (All templates). */
  chip: string;
  groups: TemplateGroup[];
  onChipChange: (value: string) => void;
  filters: TemplateFilters;
  onFiltersChange: (filters: TemplateFilters) => void;
}

/**
 * The gallery's toolbar, the CVs page's: search and group chips, then one View
 * menu (sort, its order, group by, Has a photo spot, Styles) with a count badge
 * and Clear filters while any filter is on. Active filters show below as pills
 * that remove them one by one.
 */
export default function TemplateGalleryToolbar({
  query,
  onQueryChange,
  chip,
  groups,
  onChipChange,
  filters,
  onFiltersChange,
}: TemplateGalleryToolbarProps) {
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
          placeholder: "Search templates",
          label: "Search templates",
          onClear: () => onQueryChange(""),
        }}
        filters={{
          label: "Group",
          options: [
            { value: "all", label: "All" },
            { value: "yours", label: "Yours" },
            ...groups.map((item) => ({ value: item.id, label: item.label })),
          ],
          value: chip,
          onChange: onChipChange,
        }}
      >
        <ViewMenu activeCount={activeCount} onClear={() => onFiltersChange(NO_FILTERS)}>
          <ViewSection title="Sort by">
            {SORT_FIELDS.map((item) => (
              <ToggleChip
                key={item.field}
                label={item.label}
                selected={item.field === sortField.field}
                // A new sort starts in its natural direction: newest, A to Z.
                onClick={() => item.field !== sortField.field && setSort(item.orders[0].sort)}
              />
            ))}
          </ViewSection>
          <ViewSection title="Order">
            {sortField.orders.map((order) => (
              <ToggleChip key={order.sort} label={order.label} selected={order.sort === sort} onClick={() => setSort(order.sort)} />
            ))}
          </ViewSection>
          <ViewSection title="Group by">
            {GROUP_BY_OPTIONS.map((option) => (
              <ToggleChip key={option.value} label={option.label} selected={option.value === groupBy} onClick={() => setGroupBy(option.value)} />
            ))}
          </ViewSection>
          <Divider />
          <FormControlLabel
            control={<Switch checked={filters.photo} onChange={() => onFiltersChange({ ...filters, photo: !filters.photo })} />}
            label="Has a photo spot"
            sx={{ m: 0, justifyContent: "space-between" }}
            labelPlacement="start"
          />
          <ViewSection title="Styles">
            {styles.length > 0 ? (
              styles.map((style) => (
                <ToggleChip
                  key={style.id}
                  label={`${style.name} (${style.count})`}
                  selected={filters.styleIds.includes(style.id)}
                  onClick={() => toggleStyle(style.id)}
                />
              ))
            ) : (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                No styles yet.
              </Typography>
            )}
          </ViewSection>
        </ViewMenu>
      </Toolbar>

      <Collapse in={activeCount > 0} unmountOnExit timeout={reducedMotion ? 0 : theme.tokens.motion.base}>
        <Box
          component="ul"
          aria-label="Active filters"
          sx={{ listStyle: "none", m: 0, p: 0, pt: 1.5, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}
        >
          {filters.photo && (
            <li>
              <FilterPill label="Has a photo spot" onRemove={() => onFiltersChange({ ...filters, photo: false })} />
            </li>
          )}
          {filters.styleIds.map((id) => (
            <li key={`style:${id}`}>
              <FilterPill label={`Style: ${nameOf(id)}`} removeLabel={`Remove style ${nameOf(id)}`} onRemove={() => toggleStyle(id)} />
            </li>
          ))}
          <li>
            <Button size="small" onClick={() => onFiltersChange(NO_FILTERS)}>
              Clear all
            </Button>
          </li>
        </Box>
      </Collapse>
    </Box>
  );
}
