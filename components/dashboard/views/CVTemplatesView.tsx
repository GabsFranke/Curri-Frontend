"use client";

import React, { useEffect, useRef, useState } from "react";
import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Box, Button } from "@mui/material";
import { Add as AddIcon } from "@mui/icons-material";
import PageHeader from "@/components/ui/PageHeader";
import CollectionLayout from "@/components/ui/patterns/CollectionLayout";
import { withParams } from "@/components/dashboard/cv-management/cvRoutes";
import { NEW_TEMPLATE_PATH } from "@/components/dashboard/shell/shellRoutes";
import { TEMPLATE_CARD_MIN_WIDTH, useTemplateGallery } from "@/components/dashboard/templates/gallery/TemplateGallery";
import { pluralTemplates } from "@/components/dashboard/templates/gallery/templateGalleryUtils";

/** The page's group chip and search, in the address: `?group=ats&q=serif`. */
const GROUP_PARAM = "group";
const SEARCH_PARAM = "q";

/**
 * CVTemplatesView Component
 *
 * The Templates page (`CollectionLayout`): a row per group (the user's
 * templates first, then each of Curri's groups, then all of them), or a
 * paged grid for a group chip, See all or a search. The group and the search
 * live in the URL, so Back from a template returns to them. A card opens the
 * large preview; a ctrl or middle click opens the template workspace.
 */
const CVTemplatesView: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const group = searchParams.get(GROUP_PARAM) ?? "all";
  const q = searchParams.get(SEARCH_PARAM) ?? "";
  // What the gallery wrote to the address and the address has not shown yet. An
  // address that shows something else changed from outside (the nav's Templates
  // link on `?group=ats`), and the gallery starts over from it.
  const written = useRef<string[]>([]);
  const shown = useRef(`${group}|${q}`);
  const [restarts, setRestarts] = useState(0);
  useEffect(() => {
    const now = `${group}|${q}`;
    if (now === shown.current) return;
    shown.current = now;
    const at = written.current.indexOf(now);
    if (at >= 0) {
      written.current = written.current.slice(at + 1);
    } else {
      written.current = [];
      setRestarts((count) => count + 1);
    }
  }, [group, q]);

  return (
    <TemplatesPage
      key={restarts}
      initial={{ group: group === "all" ? undefined : group, q: q || undefined }}
      onStateChange={(state) => {
        written.current.push(`${state.group}|${state.q}`);
        router.replace(
          withParams(pathname, search, { [GROUP_PARAM]: state.group === "all" ? null : state.group, [SEARCH_PARAM]: state.q === "" ? null : state.q }),
          { scroll: false }
        );
      }}
    />
  );
};

function TemplatesPage({
  initial,
  onStateChange,
}: {
  initial: { group?: string; q?: string };
  onStateChange: (state: { group: string; q: string }) => void;
}) {
  const gallery = useTemplateGallery({ initial, onStateChange });

  return (
    <Box sx={{ height: "100%", overflow: "auto", bgcolor: "background.default" }}>
      <CollectionLayout
        minCardWidth={TEMPLATE_CARD_MIN_WIDTH}
        header={
          <PageHeader
            title="Templates"
            description={
              gallery.count !== null && (
                // Announces the count as the search and the filter change it.
                <Box component="span" role="status">
                  {pluralTemplates(gallery.count)}
                </Box>
              )
            }
            actions={
              <Button component={NextLink} href={NEW_TEMPLATE_PATH} variant="contained" startIcon={<AddIcon />}>
                New template
              </Button>
            }
          />
        }
        toolbar={gallery.toolbar}
      >
        {gallery.content}
      </CollectionLayout>
    </Box>
  );
}

export default CVTemplatesView;
