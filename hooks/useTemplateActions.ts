import { useCallback } from "react";
import { useRouter } from "@/i18n/navigation";
import { mutate } from "swr";
import { useApiClient } from "@/hooks/useApiClient";
import { useUiStore } from "@/store/uiStore";
import { useTemplateViewStore } from "@/store/templateViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { templateKey } from "@/hooks/useTemplateData";
import { revalidateTemplateLists } from "@/hooks/useTemplates";
import { SHELL_PATHS } from "@/components/dashboard/shell/shellRoutes";
import { serverMessage, templatePath } from "@/components/dashboard/templates/templateUtils";
import { Template } from "@/types/style.types";

/**
 * Hook for template-related actions like duplicate, favorite, delete, etc.
 */
export const useTemplateActions = () => {
  const router = useRouter();
  const { showSnackbar } = useUiStore();
  const { setIsDeletingTemplate } = useTemplateViewStore();
  const { activeDocument, clearActiveDocument } = useActiveDocumentStore();
  const {
    deleteTemplate: deleteTemplateApi,
    duplicateTemplate: duplicateTemplateApi,
  } = useApiClient();

  /**
   * Toggle favorite status of a template (placeholder - requires user favorites table)
   */
  const toggleFavorite = useCallback(
    async (_templateId: string, _currentFavorite: boolean) => {
      showSnackbar("Favorite functionality coming soon!", "info");
    },
    [showSnackbar]
  );

  /**
   * Duplicate a template
   */
  const duplicateTemplate = useCallback(
    async (templateId: string, newName?: string) => {
      try {
        const response = await duplicateTemplateApi(
          templateId,
          newName ? { name: newName } : undefined
        );
        const duplicatedTemplate =
          (response as { data: Template })?.data || response;

        void revalidateTemplateLists();

        showSnackbar(
          `Template duplicated as "${
            duplicatedTemplate?.name || "New Template"
          }"`,
          "success"
        );

        // Optionally navigate to edit the new template
        if (duplicatedTemplate?.id) {
          router.push(templatePath(duplicatedTemplate.id));
        }

        return duplicatedTemplate;
      } catch (error) {
        showSnackbar("Failed to duplicate template", "error");
        throw error;
      }
    },
    [duplicateTemplateApi, showSnackbar, router]
  );

  /**
   * Delete a template. The server decides whether it may go (only the
   * owner's, and not while CVs use it) and its reason is shown when it
   * refuses. Only after it is gone does the page move to the gallery.
   */
  const deleteTemplate = useCallback(
    async (templateId: string) => {
      try {
        setIsDeletingTemplate(true);
        await deleteTemplateApi(templateId);

        if (activeDocument?.id === templateId) {
          clearActiveDocument();
        }
        router.push(SHELL_PATHS.templates);
        // The deleted template must not come back from the cache on a later visit.
        mutate(templateKey(templateId), null, { revalidate: false });
        void revalidateTemplateLists();

        showSnackbar("Template deleted successfully", "success");
      } catch (error) {
        showSnackbar(serverMessage(error) ?? "Failed to delete template", "error");
        throw error;
      } finally {
        setIsDeletingTemplate(false);
      }
    },
    [
      deleteTemplateApi,
      showSnackbar,
      activeDocument,
      clearActiveDocument,
      setIsDeletingTemplate,
      router,
    ]
  );

  /**
   * Preview a template (for future implementation)
   */
  const previewTemplate = useCallback(
    (template: Template) => {
      // For now, just set active and navigate - could open a modal in the future
      router.push(templatePath(template.id));
    },
    [router]
  );

  return {
    toggleFavorite,
    duplicateTemplate,
    deleteTemplate,
    previewTemplate,
  };
};
