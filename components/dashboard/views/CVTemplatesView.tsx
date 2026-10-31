"use client";

import React, { useMemo, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@auth0/nextjs-auth0";
import { Alert, Box, Button, Skeleton } from "@mui/material";
import { Add as AddIcon, DashboardOutlined as TemplatesIcon } from "@mui/icons-material";
import { visuallyHidden } from "@mui/utils";
import PageHeader from "@/components/ui/PageHeader";
import Toolbar from "@/components/ui/Toolbar";
import EmptyState from "@/components/ui/EmptyState";
import CollectionLayout from "@/components/ui/patterns/CollectionLayout";
import {
  GALLERY_CARD_MIN_WIDTH,
  GALLERY_GRID_SX,
  GALLERY_SKELETON_HEIGHT,
} from "@/components/dashboard/cv-gallery/CVGalleryGroup";
import { NEW_TEMPLATE_PATH } from "@/components/dashboard/shell/shellRoutes";
import TemplateCard from "@/components/dashboard/templates/TemplateCard";
import { isCurriTemplate, templatePath } from "@/components/dashboard/templates/templateUtils";
import { useTemplates } from "@/hooks/useTemplates";
import { useTemplateActions } from "@/hooks/useTemplateActions";
import type { Template } from "@/types/style.types";

type OwnerFilter = "all" | "yours" | "curri";

const OWNER_OPTIONS: { value: OwnerFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "yours", label: "Yours" },
  { value: "curri", label: "Curri" },
];

/** Spans every column of the collection's grid (a message, the skeletons). */
const fullRowSx = { gridColumn: "1 / -1", minWidth: 0 } as const;

const plural = (count: number) => `${count} ${count === 1 ? "template" : "templates"}`;

/**
 * CVTemplatesView Component
 *
 * The Templates page (`CollectionLayout`): every template the user can use,
 * Curri's and their own, as cards (`TemplateCard`), with a search and an
 * owner filter. A card opens the template workspace.
 */
const CVTemplatesView: React.FC = () => {
  const router = useRouter();
  // Curri's or the user's is decided by owner, so the cards wait for the user.
  const { user, isLoading: userLoading } = useUser();
  const userId = user?.sub ?? null;
  const { templates, total, isLoading: templatesLoading, error, mutate } = useTemplates();
  const isLoading = templatesLoading || userLoading;
  const { duplicateTemplate, deleteTemplate } = useTemplateActions();
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState<OwnerFilter>("all");

  const shown = useMemo(() => {
    const search = query.trim().toLowerCase();
    return templates.filter(
      (template) =>
        (owner === "all" || (owner === "curri") === isCurriTemplate(template, userId)) &&
        (!search ||
          template.name.toLowerCase().includes(search) ||
          Boolean(template.description?.toLowerCase().includes(search)))
    );
  }, [templates, query, owner, userId]);

  const filtered = query.trim() !== "" || owner !== "all";
  // A failed refresh keeps the templates already loaded.
  const failed = Boolean(error) && templates.length === 0;
  // The API's total counts templates past the first page too.
  const count = Math.max(total ?? 0, templates.length);

  // The actions report their own failures in a snackbar.
  const handleDuplicate = (templateId: string) => void duplicateTemplate(templateId).catch(() => undefined);
  const handleDelete = (template: Template) => void deleteTemplate(template.id).catch(() => undefined);

  const renderContent = () => {
    if (isLoading) {
      return (
        <Box role="status" aria-busy sx={{ ...fullRowSx, ...GALLERY_GRID_SX }}>
          <Box component="span" sx={visuallyHidden}>
            Loading templates
          </Box>
          {Array.from({ length: 8 }, (_, i) => (
            <Box
              key={i}
              aria-hidden
              sx={(theme) => ({
                border: 1,
                borderColor: "divider",
                borderRadius: `${theme.tokens.radius.lg}px`,
                overflow: "hidden",
              })}
            >
              <Skeleton variant="rectangular" height={GALLERY_SKELETON_HEIGHT} />
              <Box sx={{ p: 1.5 }}>
                <Skeleton variant="text" width="70%" />
                <Skeleton variant="text" width="30%" />
              </Box>
            </Box>
          ))}
        </Box>
      );
    }
    if (failed) {
      return (
        <Alert
          severity="error"
          sx={fullRowSx}
          action={
            <Button color="inherit" size="small" onClick={() => mutate()} sx={{ fontWeight: 600 }}>
              Retry
            </Button>
          }
        >
          Failed to load templates. Please try again.
        </Alert>
      );
    }
    if (shown.length === 0) {
      return (
        <Box sx={fullRowSx}>
          <EmptyState
            icon={<TemplatesIcon />}
            title="No templates found"
            description={filtered ? "Try adjusting your search or filters." : "No templates available."}
            action={
              filtered
                ? {
                    label: "Clear filters",
                    onClick: () => {
                      setQuery("");
                      setOwner("all");
                    },
                  }
                : undefined
            }
          />
        </Box>
      );
    }
    return shown.map((template) => (
      <TemplateCard
        key={template.id}
        template={template}
        curri={isCurriTemplate(template, userId)}
        onOpen={(templateId) => router.push(templatePath(templateId))}
        onDuplicate={handleDuplicate}
        onDelete={handleDelete}
      />
    ));
  };

  return (
    <Box sx={{ height: "100%", overflow: "auto", bgcolor: "background.default" }}>
      <CollectionLayout
        minCardWidth={GALLERY_CARD_MIN_WIDTH}
        header={
          <PageHeader
            title="Templates"
            description={
              !isLoading &&
              !failed && (
                // Announces the count as the search and the filter change it.
                <Box component="span" role="status">
                  {shown.length === count ? plural(count) : `Showing ${shown.length} of ${plural(count)}`}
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
        toolbar={
          <Toolbar
            search={{ value: query, onChange: setQuery, placeholder: "Search templates", label: "Search templates" }}
            filters={{
              label: "Owner",
              options: OWNER_OPTIONS,
              value: owner,
              onChange: (value) => setOwner(value as OwnerFilter),
            }}
          />
        }
      >
        {renderContent()}
      </CollectionLayout>
    </Box>
  );
};

export default CVTemplatesView;
