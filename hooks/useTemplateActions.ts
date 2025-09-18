import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { useApiClient } from "@/hooks/useApiClient";
import { useUiStore } from "@/store/uiStore";
import { useTemplateViewStore } from "@/store/templateViewStore";
import { Template } from "@/types/style.types";

/**
 * Hook for template-related actions like duplicate, favorite, delete, etc.
 */
export const useTemplateActions = () => {
  const router = useRouter();
  const { showSnackbar } = useUiStore();
  const { setActiveTemplateId, setIsDeletingTemplate } = useTemplateViewStore();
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
        // Step 1: Set deletion in progress state
        setIsDeletingTemplate(true);

        // Step 2: Clear the active template ID FIRST to prevent race conditions
        const activeTemplateId =
          useTemplateViewStore.getState().activeTemplateId;
        if (activeTemplateId === templateId) {
          setActiveTemplateId(null);
        }

        // Step 3: Invalidate the specific template cache to prevent 404 errors
        mutate(`/api/v1/templates/${templateId}`, null, { revalidate: false });

        // Step 4: Call the delete API
        await deleteTemplateApi(templateId);

        // Step 5: Revalidate the templates list to update the UI
        mutate(
          (key) => typeof key === "string" && key.includes("/api/v1/templates"),
          undefined,
          { revalidate: true }
        );

        showSnackbar("Template deleted successfully", "success");
      } catch (error) {
        showSnackbar("Failed to delete template", "error");
        throw error;
      } finally {
        // Step 6: Always clear the deletion state
        setIsDeletingTemplate(false);
      }
    },
    [
      deleteTemplateApi,
      showSnackbar,
      setActiveTemplateId,
      setIsDeletingTemplate,
    ]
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
