"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@auth0/nextjs-auth0";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TemplatePreview from "@/components/dashboard/templates/gallery/TemplatePreview";
import type { PublicTemplate } from "@/components/features/types";
import { isPlainClick } from "@/components/jobs/plainClick";
import { PublicSection, SectionHead } from "@/components/public";
import { styleGroups, styleSlug } from "@/lib/templates/publicTemplateStyles";
import PublicTemplateCard from "./PublicTemplateCard";
import { CARD_WIDTH } from "./sizes";
import StyleChip from "./StyleChip";
import { templateHref, toListItem } from "./templateLinks";

/** How many cards, from the top of the grid, load their previews at once. */
const EAGER_CARDS = 4;
/** The address parameter that holds the chosen style. */
const STYLE_PARAM = "style";

export interface TemplatesGalleryProps {
  templates: PublicTemplate[];
}

interface GalleryViewProps extends TemplatesGalleryProps {
  /** The chosen style's slug; null for All. */
  selected: string | null;
  onSelect: (slug: string | null) => void;
}

/** The band's chips, grid and preview, for a given choice. */
function GalleryView({ templates, selected, onSelect }: GalleryViewProps) {
  const { user } = useUser();
  const signedIn = Boolean(user);
  const [previewing, setPreviewing] = useState(false);
  const [index, setIndex] = useState(0);
  const groups = useMemo(() => styleGroups(templates), [templates]);
  // An unknown slug is All.
  const chosen = groups.find((group) => styleSlug(group.style) === selected) ?? null;
  const shown = chosen ? chosen.templates : templates;
  const items = useMemo(() => shown.map(toListItem), [shown]);
  const keyById = useMemo(() => new Map(templates.map((template) => [template.id, template.key])), [templates]);

  return (
    <PublicSection id="templates" alt labelledBy="templates-title">
      <SectionHead
        eyebrow="Gallery"
        title={`${templates.length} templates.`}
        titleId="templates-title"
        text="Pick one, then change fonts, colours and spacing, or ask Curri to redesign it."
        sx={{ mb: groups.length > 0 ? 3 : 4 }}
      />
      {groups.length > 0 && (
        <Box role="group" aria-label="Filter by style" sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 4 }}>
          <StyleChip name="All" selected={chosen === null} onClick={() => onSelect(null)} />
          {groups.map(({ style, templates: list }) => (
            <StyleChip
              key={style}
              name={style}
              count={list.length}
              selected={chosen?.style === style}
              onClick={() => onSelect(styleSlug(style))}
            />
          ))}
        </Box>
      )}
      <Box sx={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_WIDTH}px, 1fr))`, gap: 2 }}>
        {shown.map((template, position) => (
          <PublicTemplateCard
            key={template.id}
            template={template}
            eager={position < EAGER_CARDS}
            onOpen={(event) => {
              // A ctrl, cmd, shift or middle click is the browser's: the template's page opens in a new tab.
              if (!isPlainClick(event)) return;
              event.preventDefault();
              setIndex(position);
              setPreviewing(true);
            }}
            meta={
              <Button
                href={templateHref(template.id, signedIn)}
                size="small"
                fullWidth
                sx={(theme) => ({
                  color: "primary.text",
                  bgcolor: "primary.soft",
                  border: `1px solid ${theme.palette.primary.line}`,
                  "&:hover": { bgcolor: "primary.soft", borderColor: "primary.main" },
                })}
              >
                Use this template
              </Button>
            }
          />
        ))}
      </Box>
      <TemplatePreview
        list={previewing ? { total: items.length } : null}
        items={items}
        index={index}
        opened={null}
        onIndexChange={setIndex}
        onClose={() => setPreviewing(false)}
        actions={(template) => (
          <>
            <Button size="small" color="inherit" href={`/templates/${keyById.get(template.id)}`} sx={{ whiteSpace: "nowrap" }}>
              Template page
            </Button>
            <Button size="small" variant="contained" href={templateHref(template.id, signedIn)} sx={{ whiteSpace: "nowrap" }}>
              Use this template
            </Button>
          </>
        )}
      />
    </PublicSection>
  );
}

/** The chosen style lives in the address (?style=modern), so a filtered view can be shared. */
function FilteredGallery({ templates }: TemplatesGalleryProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const onSelect = useCallback(
    (slug: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (slug) params.set(STYLE_PARAM, slug);
      else params.delete(STYLE_PARAM);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );
  return <GalleryView templates={templates} selected={searchParams.get(STYLE_PARAM)} onSelect={onSelect} />;
}

/**
 * The templates band of /templates: every template once in a grid, style
 * chips that filter it, and a card that opens the large preview on a plain
 * click while staying a link to the template's own page. The server HTML
 * holds every card (the Suspense fallback is the unfiltered view), so search
 * engines see each link.
 */
export default function TemplatesGallery({ templates }: TemplatesGalleryProps) {
  return (
    <Suspense fallback={<GalleryView templates={templates} selected={null} onSelect={() => {}} />}>
      <FilteredGallery templates={templates} />
    </Suspense>
  );
}
