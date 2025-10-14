import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { useApiClient } from "@/hooks/useApiClient";
import { useUiStore } from "@/store/uiStore";
import { useTemplateViewStore } from "@/store/templateViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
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
          router.push(`/dashboard/cv-templates/${duplicatedTemplate.id}`);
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
        if (activeDocument?.id === templateId) {
          clearActiveDocument();
        }

        // Step 3: Navigate to the base templates page to remove the deleted template ID from URL
        // This should happen BEFORE the API call to prevent the component from trying to fetch the deleted template
        router.push("/dashboard/cv-templates");

        // Step 4: Invalidate the specific template cache to prevent 404 errors
        mutate(`/api/v1/templates/${templateId}`, null, { revalidate: false });

        // Step 5: Call the delete API
        await deleteTemplateApi(templateId);

        // Step 6: Revalidate the templates list to update the UI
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
        // Step 7: Always clear the deletion state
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
   * Edit a template (navigate to template editor)
   */
  const editTemplate = useCallback(
    (template: Template) => {
      // Check if template is public
      if (template.is_public) {
        showSnackbar("Cannot edit public templates", "error");
        return;
      }

      router.push(`/dashboard/cv-templates/${template.id}`);
    },
    [router, showSnackbar]
  );

  /**
   * Preview a template (for future implementation)
   */
  const previewTemplate = useCallback(
    (template: Template) => {
      // For now, just set active and navigate - could open a modal in the future
      router.push(`/dashboard/cv-templates/${template.id}`);
    },
    [router]
  );

  return {
    toggleFavorite,
    duplicateTemplate,
    deleteTemplate,
    editTemplate,
    previewTemplate,
  };
};
