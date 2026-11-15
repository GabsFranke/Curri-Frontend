"use client";

import React, { useEffect, useRef } from "react";
import { Link as NextLink } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { Box, Button } from "@mui/material";
import { Add as AddIcon } from "@mui/icons-material";
import PageHeader from "@/components/ui/PageHeader";
import CollectionLayout from "@/components/ui/patterns/CollectionLayout";
import { withParams } from "@/components/dashboard/cv-management/cvRoutes";
import { NEW_TEMPLATE_PATH } from "@/components/dashboard/shell/shellRoutes";
import { TEMPLATE_CARD_MIN_WIDTH, useTemplateGallery } from "@/components/dashboard/templates/gallery/TemplateGallery";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";

/** The page's group chip and search, in the address: `?group=modern&q=serif`. */
const GROUP_PARAM = "group";
const SEARCH_PARAM = "q";

/**
 * CVTemplatesView Component
 *
 * The Templates page (`CollectionLayout`): a row per style (the user's
 * templates first, then each style, then all of them), or a paged grid for
 * a chip, See all or a search. The group (a style's id, `with-photo`, ...)
 * and the search live in the URL: a new group is a history entry, so the
 * browser's Back and Forward walk through the groups, and Back from a template returns to them;
 * typing in the search replaces the entry. A card opens the large preview; a
 * ctrl or middle click opens the template workspace.
 */
const CVTemplatesView: React.FC = () => {
  const t = useTranslations("cv.templatesView");
  const tGallery = useTranslations("cv.templateGallery");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const group = searchParams.get(GROUP_PARAM) ?? "all";
  const q = searchParams.get(SEARCH_PARAM) ?? "";
  // What the gallery wrote to the address and the address has not shown yet. An
  // address that shows something else changed from outside (Back, Forward, the
  // nav's Templates link on `?group=modern`), and the gallery follows it.
  const written = useRef<string[]>([]);
  const shown = useRef(`${group}|${q}`);

  const { goTo, count, toolbar, content } = useTemplateGallery({
    initial: { group: group === "all" ? undefined : group, q: q || undefined },
    onStateChange: (state, history) => {
      written.current.push(`${state.group}|${state.q}`);
      const href = withParams(pathname, search, {
        [GROUP_PARAM]: state.group === "all" ? null : state.group,
        [SEARCH_PARAM]: state.q === "" ? null : state.q,
      });
      if (history === "push") router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    },
  });

  useEffect(() => {
    const now = `${group}|${q}`;
    if (now === shown.current) return;
    shown.current = now;
    const at = written.current.indexOf(now);
    if (at >= 0) {
      written.current = written.current.slice(at + 1);
    } else {
      written.current = [];
      goTo({ group, q });
    }
  }, [group, q, goTo]);

  return (
    <Box sx={[{ height: "100%", overflow: "auto", bgcolor: "background.default" }, thinScrollbarSx]}>
      <CollectionLayout
        minCardWidth={TEMPLATE_CARD_MIN_WIDTH}
        header={
          <PageHeader
            title={t("title")}
            description={
              // Announces the count as the search and the filters change it; the line is there before the first count, so nothing moves when it arrives.
              <Box component="span" role="status">
                {count === null ? " " : tGallery("templatesCount", { count })}
              </Box>
            }
            actions={
              <Button component={NextLink} href={NEW_TEMPLATE_PATH} variant="contained" startIcon={<AddIcon />}>
                {t("newTemplate")}
              </Button>
            }
          />
        }
        toolbar={toolbar}
      >
        {content}
      </CollectionLayout>
    </Box>
  );
};

export default CVTemplatesView;
