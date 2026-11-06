"use client";

import React from "react";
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
  const gallery = useTemplateGallery({
    initial: { group: searchParams.get(GROUP_PARAM) ?? undefined, q: searchParams.get(SEARCH_PARAM) ?? undefined },
    onStateChange: ({ group, q }) =>
      router.replace(
        withParams(pathname, search, { [GROUP_PARAM]: group === "all" ? null : group, [SEARCH_PARAM]: q === "" ? null : q }),
        { scroll: false }
      ),
  });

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
};

export default CVTemplatesView;
