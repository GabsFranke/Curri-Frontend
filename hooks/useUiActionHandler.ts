import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useUiStore } from "@/store/uiStore";
import { useProfileStore, SuggestionData } from "@/store/profileStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { useCvViewStore } from "@/store/cvViewStore";
import { UiAction } from "@/lib/apiClient";
import logger from "@/lib/logger";
import { useChatSessionState } from "./useChatSessionState";
import { mutate } from "swr";
import { produce } from "immer";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { revalidateSection } from "./useSection";

export const useUiActionHandler = (sessionId: string | null) => {
  const router = useRouter();
  const { showSnackbar } = useUiStore();
  const { applyAgentSuggestions, updateProfileItem } = useProfileStore();
  const { setActiveAgentId } = useChatSessionState(sessionId);
  const { updateDocument, getDocumentState, initializeDocument, refreshDocument } =
    useDocumentEditingStore();
  const { optimisticallyUpdateCvData } = useCvViewStore();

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
            
            logger.debug(`[UiActionHandler] TEMPLATE_UPDATED for ${templateId}`);
            
            // Revalidate BOTH the template metadata AND the composed template
            // The composed template is what's actually used for rendering
            Promise.all([
              mutate(`/api/v1/templates/${templateId}`, undefined, {
                revalidate: true,
              }),
              mutate(`/api/v1/templates/${templateId}/compose`, undefined, {
                revalidate: true,
              }),
            ]).then(([freshData]) => {
              logger.debug(`[UiActionHandler] Fresh template data received:`, freshData);
              
              // After SWR revalidates, sync the document editing store with fresh data
              if (freshData) {
                const docState = getDocumentState(templateId);
                if (docState) {
                  logger.debug(`[UiActionHandler] Refreshing document editing store for ${templateId}`);
                  refreshDocument(templateId, freshData);
                } else {
                  // If document isn't in the store yet, initialize it
                  logger.debug(`[UiActionHandler] Initializing document in store for ${templateId}`);
                  initializeDocument(templateId, freshData, "template");
                }
              }
            }).catch((error) => {
              logger.error(`[UiActionHandler] Error revalidating template ${templateId}:`, error);
            });
            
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

            // Convert camelCase section name from backend to SCREAMING_SNAKE_CASE used by frontend
            // Backend sends: 'aboutMe', 'experience', etc.
            // Frontend uses: 'ABOUT_ME', 'EXPERIENCE', etc.
            const sectionTypeMap: Record<string, string> = {
              'aboutMe': 'ABOUT_ME',
              'experience': 'EXPERIENCE',
              'education': 'EDUCATION',
              'skills': 'SKILLS',
              'skillsSummary': 'SKILLS_SUMMARY',
              'projects': 'PROJECTS',
              'certifications': 'CERTIFICATIONS',
              'publications': 'PUBLICATIONS',
              'awards': 'AWARDS',
              'volunteerExperience': 'VOLUNTEER_EXPERIENCE',
            };
            
            const frontendSectionType = sectionTypeMap[section] || section.toUpperCase();
            
            logger.debug(
              `[UiActionHandler] Converting section type: ${section} -> ${frontendSectionType}`
            );

            // Force immediate revalidation with proper cache invalidation
            // Use Promise to ensure revalidation completes before showing snackbar
            revalidateSection(frontendSectionType, true)
              .then(() => {
                logger.debug(
                  `[UiActionHandler] Successfully revalidated ${frontendSectionType}`
                );
                // Show notification after data is refreshed
                showSnackbar(message, "info");
              })
              .catch((error) => {
                logger.error(
                  `[UiActionHandler] Error revalidating section ${frontendSectionType}:`,
                  error
                );
                // Still show notification even if revalidation fails
                showSnackbar(message, "info");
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
      updateDocument,
      optimisticallyUpdateCvData,
      getDocumentState,
      refreshDocument,
      initializeDocument,
    ]
  );

  return { processUiAction };
};
