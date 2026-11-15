/*
 * Links and shapes shared by the public template pages, in a plain module:
 * a server page that imports a value from a "use client" file gets a
 * reference, not the value.
 */
import { newCvPath } from "@/components/dashboard/cv-management/cvRoutes";
import type { PublicTemplate } from "@/components/features/types";
import { signUpHref } from "@/lib/jobs/boardUrlState";
import { localePath } from "@/lib/i18n/seo";
import type { TemplateListItem } from "@/types/style.types";

/** Where Use this template goes: New CV with that template chosen, through sign-up when the visitor is not signed in. */
export const templateHref = (templateId: string, signedIn: boolean, locale: string): string => {
  const path = localePath(locale, newCvPath(null, null, templateId));
  return signedIn ? path : signUpHref(path, locale);
};

/** The preview's template, in the shape the gallery's preview takes. */
export const toListItem = (template: PublicTemplate): TemplateListItem => ({
  id: template.id,
  name: template.name,
  description: template.description ?? undefined,
  styleIds: template.styles,
  styles: template.styles.map((name) => ({ id: name, name })),
  has_photo_spot: template.has_photo_spot,
  is_public: true,
  auth0_user_id: null,
  preview_image_url: null,
  thumbnailUrl: template.card,
  previewPageUrls: template.pages,
  check: null,
  created_at: "",
  updated_at: "",
});
