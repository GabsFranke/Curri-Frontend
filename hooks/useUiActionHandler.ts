import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useUiStore } from "@/store/uiStore";
import { useProfileStore, SuggestionData } from "@/store/profileStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { useCvViewStore } from "@/store/cvViewStore";
import { useVersionStore } from "@/store/versionStore";
import { UiAction } from "@/lib/apiClient";
import logger from "@/lib/logger";
import { useChatSessionState } from "./useChatSessionState";
import { mutate } from "swr";
import { produce } from "immer";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

export const useUiActionHandler = (sessionId: string | null) => {
  const router = useRouter();
  const { showSnackbar } = useUiStore();
  const { applyAgentSuggestions, updateProfileItem } = useProfileStore();
  const { setActiveAgentId } = useChatSessionState(sessionId);
  const { bumpStyleRevision, updateDocument, getDocumentState } =
    useDocumentEditingStore();
  const { optimisticallyUpdateCvData } = useCvViewStore();
  const { refreshSection } = useVersionStore();

  const processUiAction = useCallback(
    (uiAction: UiAction): boolean => {
      if (!uiAction) return false;
      logger.debug("Processing UI Action:", uiAction);
      switch (uiAction.type) {
        case "REDIRECT":
          if (uiAction.payload && typeof uiAction.payload.path === "string") {
            router.push(uiAction.payload.path);
            return true;
          }
          break;
        case "SET_AGENT_SELECTOR":
          if (
            uiAction.payload &&
            typeof uiAction.payload.agentId === "string"
          ) {
            setActiveAgentId(uiAction.payload.agentId);
          }
          break;
        case "SHOW_SNACKBAR":
          if (
            uiAction.payload &&
            typeof uiAction.payload.message === "string"
          ) {
            showSnackbar(
              uiAction.payload.message,
              uiAction.payload.severity as
                | "success"
                | "error"
                | "warning"
                | "info"
            );
          }
          break;
        case "UPDATE_STATE":
          if (uiAction.payload) {
            applyAgentSuggestions(
              uiAction.payload as Record<string, SuggestionData>
            );
          }
          break;
        case "UPDATE_PROFILE_ITEM":
          if (uiAction.payload) {
            updateProfileItem(uiAction.payload);
          }
          break;
        case "UPDATE_CV_SECTION":
          if (
            uiAction.payload &&
            typeof uiAction.payload.cvId === "string" &&
            typeof uiAction.payload.section === "string" &&
            uiAction.payload.content
          ) {
            const { cvId, section, content } = uiAction.payload;

            const docState = getDocumentState(cvId);
            if (!docState) break;

            const newDocumentState = produce(
              docState.current,
              (draft: CvWithTemplate) => {
                if (!draft.preview_content) {
                  draft.preview_content = {};
                }
                draft.preview_content[section] = content;
              }
            );

            // Centralized cache update
            optimisticallyUpdateCvData(cvId, newDocumentState);

            // Update document editing store (for undo/redo, dirty state)
            updateDocument(cvId, newDocumentState);
          }
          break;
        case "FOCUS_CV":
          if (uiAction.payload && typeof uiAction.payload.cvId === "string") {
            const { cvId } = uiAction.payload;
            // Revalidate the CVs list to ensure it's up-to-date
            mutate(
              (key) => typeof key === "string" && key.startsWith("/api/v1/cvs"),
              undefined,
              { revalidate: true }
            );
            router.push(`/dashboard/my-cvs/${cvId}`);
            return true;
          }
          break;
        case "TEMPLATE_CREATED":
          if (uiAction.payload && uiAction.payload.template) {
            const { template } = uiAction.payload as {
              template: { id: string };
            };
            // Revalidate templates list
            mutate(
              (key) =>
                typeof key === "string" && key.includes("/api/v1/templates"),
              undefined,
              { revalidate: true }
            );
            router.push(`/dashboard/cv-templates/${template.id}`);
            return true;
          }
          break;
        case "TEMPLATE_UPDATED":
          if (uiAction.payload && uiAction.payload.templateId) {
            const { templateId } = uiAction.payload as { templateId: string };
            // Force immediate revalidation of the template data to get fresh content from server
            // This will trigger a fresh API call and update the SWR cache
            mutate(`/api/v1/templates/${templateId}`, undefined, {
              revalidate: true,
            });
            // Also bump the style revision to force a re-render of the preview
            bumpStyleRevision(templateId);
            return true;
          }
          break;
        case "PROFILE_ITEMS_STAGED":
          if (uiAction.payload && uiAction.payload.section) {
            const {
              section,
              created = [],
              enhanced = [],
              updated = [],
              skipped = [],
            } = uiAction.payload as {
              section: string;
              created?: Array<Record<string, unknown>>;
              enhanced?: Array<Record<string, unknown>>;
              updated?: Array<Record<string, unknown>>;
              skipped?: Array<Record<string, unknown>>;
            };

            logger.debug(
              `[UiActionHandler] PROFILE_ITEMS_STAGED for ${section}:`,
              {
                created: created.length,
                enhanced: enhanced.length,
                updated: updated.length,
                skipped: skipped.length,
              }
            );

            // Refresh the section to get the latest data including new drafts
            refreshSection(section)
              .then(() => {
                // Build notification message
                const parts: string[] = [];
                const totalNew = created.length + enhanced.length;
                const totalUpdated = updated.length;

                if (totalNew > 0) {
                  parts.push(
                    `${totalNew} new ${totalNew === 1 ? "item" : "items"}`
                  );
                }
                if (totalUpdated > 0) {
                  parts.push(
                    `${totalUpdated} updated ${totalUpdated === 1 ? "item" : "items"}`
                  );
                }

                const message =
                  parts.length > 0
                    ? `AI suggested ${parts.join(" and ")} for review`
                    : "AI suggestions ready for review";

                // Show notification
                showSnackbar(message, "info");

                logger.debug(
                  `[UiActionHandler] Successfully refreshed ${section} and showed notification`
                );
              })
              .catch((error) => {
                logger.error(
                  `[UiActionHandler] Error refreshing section ${section}:`,
                  error
                );
                showSnackbar(
                  "Failed to load AI suggestions. Please refresh the page.",
                  "error"
                );
              });

            return true;
          }
          break;
        default:
          logger.warn("Unknown uiAction type:", uiAction.type);
      }
      return false;
    },
    [
      router,
      setActiveAgentId,
      applyAgentSuggestions,
      showSnackbar,
      updateProfileItem,
      bumpStyleRevision,
      updateDocument,
      optimisticallyUpdateCvData,
      getDocumentState,
      refreshSection,
    ]
  );

  return { processUiAction };
};
