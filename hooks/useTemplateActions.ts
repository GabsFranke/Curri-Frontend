import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { useApiClient } from "@/hooks/useApiClient";
import { useUiStore } from "@/store/uiStore";
import { useTemplateEditorStore } from "@/store/templateEditorStore";
import { Template } from "@/types/style.types";

/**
 * Hook for template-related actions like duplicate, favorite, delete, etc.
 */
export const useTemplateActions = () => {
  const router = useRouter();
  const { showSnackbar } = useUiStore();
  const { setActiveTemplateId } = useTemplateEditorStore();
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

        // Revalidate templates list
        mutate(
          (key) => typeof key === "string" && key.includes("/api/v1/templates"),
          undefined,
          { revalidate: true }
        );

        showSnackbar(
          `Template duplicated as "${
            duplicatedTemplate?.name || "New Template"
          }"`,
          "success"
        );

        // Optionally navigate to edit the new template
        if (duplicatedTemplate?.id) {
          setActiveTemplateId(duplicatedTemplate.id);
          router.push("/dashboard/cv-templates");
        }

        return duplicatedTemplate;
      } catch (error) {
        showSnackbar("Failed to duplicate template", "error");
        throw error;
      }
    },
    [duplicateTemplateApi, showSnackbar, setActiveTemplateId, router]
  );

  /**
   * Delete a template
   */
  const deleteTemplate = useCallback(
    async (templateId: string, template?: Template) => {
      // Check if template is public
      if (template?.is_public) {
        showSnackbar("Cannot delete public templates", "error");
        return;
      }

      try {
        await deleteTemplateApi(templateId);

        // Revalidate templates list
        mutate(
          (key) => typeof key === "string" && key.includes("/api/v1/templates"),
          undefined,
          { revalidate: true }
        );

        // Clear active template if it was deleted
        const activeTemplateId =
          useTemplateEditorStore.getState().activeTemplateId;
        if (activeTemplateId === templateId) {
          setActiveTemplateId(null);
        }

        showSnackbar("Template deleted successfully", "success");
      } catch (error) {
        showSnackbar("Failed to delete template", "error");
        throw error;
      }
    },
    [deleteTemplateApi, showSnackbar, setActiveTemplateId]
  );

  /**
   * Edit a template (navigate to template editor)
   */
  const editTemplate = useCallback(
    (template: Template) => {
      // Check if template is public
      if (template.is_public) {
        showSnackbar("Cannot edit public templates", "error");
        return;
      }

      setActiveTemplateId(template.id);
      router.push("/dashboard/cv-templates");
    },
    [setActiveTemplateId, router, showSnackbar]
  );

  /**
   * Preview a template (for future implementation)
   */
  const previewTemplate = useCallback(
    (template: Template) => {
      // For now, just set active and navigate - could open a modal in the future
      setActiveTemplateId(template.id);
      router.push("/dashboard/cv-templates");
    },
    [setActiveTemplateId, router]
  );

  return {
    toggleFavorite,
    duplicateTemplate,
    deleteTemplate,
    editTemplate,
    previewTemplate,
  };
};
