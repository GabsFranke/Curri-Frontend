import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "@/i18n/navigation";
import { useUiStore } from "@/store/uiStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { useCvViewStore } from "@/store/cvViewStore";
import { UiAction } from "@/lib/apiClient";
import logger from "@/lib/logger";
import { mutate } from "swr";
import { produce } from "immer";
import isEqual from "lodash/isEqual";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { revalidateSection } from "./useSection";
import { isCvListKey } from "./useCvList";
import { revalidateTemplateLists } from "./useTemplates";
import { templateKey } from "./useTemplateData";
import { composedKey } from "./useComposedTemplate";
import { getSessionTodos } from "@/lib/api/agent";
import { useChatStore } from "@/store/chatStore";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { isRunAlive } from "./useCurriRunStatus";

export const useUiActionHandler = (sessionId: string | null) => {
  const router = useRouter();
  // One selector for the one action this hook renders with; the other stores are read when an action runs,
  // so a write to them (a CV line edit) does not re-render the chat.
  const showSnackbar = useUiStore((state) => state.showSnackbar);
  const t = useTranslations("app.hooks.uiAction");
  // Read when an action runs, not a dependency: the handler keeps its identity.
  const tRef = useRef(t);
  tRef.current = t;

  // When this session's run ends, Curri is no longer writing the CVs it wrote to or opened.
  // Only a run that ends counts: a session that has not started yet keeps them.
  const isRunning = useChatStore((state) => isRunAlive(sessionId ? state.sessions[sessionId]?.streamState : undefined));
  const wasRunningRef = useRef(false);
  useEffect(() => {
    if (isRunning) {
      wasRunningRef.current = true;
      return;
    }
    if (wasRunningRef.current && sessionId) useCvSuggestionStore.getState().endRun(sessionId);
    wasRunningRef.current = false;
  }, [isRunning, sessionId]);
  // A chat Curri ran in the background closes as its run ends, before it sees the end.
  useEffect(
    () => () => {
      const ended = !isRunAlive(sessionId ? useChatStore.getState().sessions[sessionId]?.streamState : undefined);
      if (wasRunningRef.current && ended && sessionId) useCvSuggestionStore.getState().endRun(sessionId);
    },
    [sessionId]
  );

  // Batch UPDATE_CV_SECTION actions to prevent overwhelming React
  const cvSectionBatchRef = useRef<{
    cvId: string;
    updates: Map<string, unknown>;
    /** The CV's `updated_at` after Curri's latest write in the batch. */
    updatedAt: string | null;
    timeoutId: NodeJS.Timeout | null;
  } | null>(null);

  const flushCvSectionBatch = useCallback(() => {
    if (!cvSectionBatchRef.current) return;

    const { cvId, updates, updatedAt } = cvSectionBatchRef.current;
    cvSectionBatchRef.current = null;

    const editing = useDocumentEditingStore.getState();
    const docState = editing.getDocumentState(cvId);
    if (!docState) {
      logger.warn(`[UiActionHandler] No document state found for CV ${cvId}`);
      return;
    }

    // Apply all batched updates at once
    const newDocumentState = produce(
      docState.current,
      (draft: CvWithTemplate) => {
        if (!draft.preview_content) {
          draft.preview_content = {};
        }
        updates.forEach((content, section) => {
          draft.preview_content![section] = content;
        });
      }
    );

    logger.debug(
      `[UiActionHandler] Flushing ${updates.size} batched CV section updates for ${cvId}`
    );

    // Curri's rewrites show as tracked changes in the CV workspace.
    useCvSuggestionStore
      .getState()
      .record(
        cvId,
        (docState.current as unknown as CvWithTemplate).preview_content,
        (newDocumentState as unknown as CvWithTemplate).preview_content,
        sessionId ?? ""
      );

    // Single optimistic update for all sections
    useCvViewStore.getState().optimisticallyUpdateCvData(cvId, newDocumentState);
    editing.updateDocument(cvId, newDocumentState);
    // Curri saved these sections on the server already: they are not unsaved changes.
    useDocumentEditingStore.setState((state) => {
      const doc = state.documents.get(cvId);
      if (!doc) return;
      const original = doc.original as unknown as CvWithTemplate;
      original.preview_content = { ...(original.preview_content ?? {}), ...Object.fromEntries(updates) };
      doc.isDirty = !isEqual(doc.current, doc.original);
      // The CV's version moved on with Curri's write: the next save expects it.
      if (updatedAt) doc.serverUpdatedAt = updatedAt;
    });
  }, [sessionId]);

  const batchCvSectionUpdate = useCallback(
    (cvId: string, section: string, content: unknown, updatedAt: string | null) => {
      // If this is a different CV, flush the previous batch immediately
      if (cvSectionBatchRef.current && cvSectionBatchRef.current.cvId !== cvId) {
        if (cvSectionBatchRef.current.timeoutId) {
          clearTimeout(cvSectionBatchRef.current.timeoutId);
        }
        flushCvSectionBatch();
      }

      // Initialize or update the batch
      if (!cvSectionBatchRef.current || cvSectionBatchRef.current.cvId !== cvId) {
        cvSectionBatchRef.current = {
          cvId,
          updates: new Map(),
          updatedAt: null,
          timeoutId: null,
        };
      }

      cvSectionBatchRef.current.updates.set(section, content);
      if (updatedAt) cvSectionBatchRef.current.updatedAt = updatedAt;

      // Clear existing timeout
      if (cvSectionBatchRef.current.timeoutId) {
        clearTimeout(cvSectionBatchRef.current.timeoutId);
      }

      // Set new timeout to flush after 50ms of inactivity
      cvSectionBatchRef.current.timeoutId = setTimeout(() => {
        flushCvSectionBatch();
      }, 50);
    },
    [flushCvSectionBatch]
  );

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
        case "UPDATE_CV_SECTION":
          if (
            uiAction.payload &&
            typeof uiAction.payload.cvId === "string" &&
            typeof uiAction.payload.section === "string" &&
            uiAction.payload.content
          ) {
            const { cvId, section, content, updated_at } = uiAction.payload;
            
            // Batch updates to prevent overwhelming React with rapid updates
            batchCvSectionUpdate(cvId, section, content, typeof updated_at === "string" ? updated_at : null);
          }
          break;
        case "FOCUS_CV":
          if (uiAction.payload && typeof uiAction.payload.cvId === "string") {
            const { cvId } = uiAction.payload;
            // Curri made (or is tailoring) this CV: its sections appear as it writes them.
            if (sessionId) useCvSuggestionStore.getState().markWriting(cvId, sessionId);
            // Revalidate the CVs list to ensure it's up-to-date. No data
            // argument: `undefined` would empty every CV key until it reloads.
            mutate(isCvListKey);
            // An open CV keeps the document it loaded: Curri may have changed its language and
            // section titles since. Read it again and take those; no data argument, as above.
            if (useDocumentEditingStore.getState().getDocumentState(cvId)) {
              mutate(`/api/v1/cvs/${cvId}/view`)
                .then((fresh) => {
                  if (fresh) useDocumentEditingStore.getState().syncServerFields(cvId, fresh);
                })
                .catch((error) => {
                  logger.error(`[UiActionHandler] Error revalidating CV ${cvId}:`, error);
                });
            }
            router.push(`/dashboard/my-cvs/${cvId}`);
            return true;
          }
          break;
        case "TEMPLATE_CREATED":
          if (uiAction.payload && uiAction.payload.template) {
            const { template } = uiAction.payload as {
              template: { id: string };
            };
            // The lists, the paged gallery and the pickers; a template nothing has opened has no cache to empty.
            void revalidateTemplateLists();
            router.push(`/dashboard/cv-templates/${template.id}`);
            return true;
          }
          break;
        case "TEMPLATE_UPDATED":
          if (uiAction.payload && uiAction.payload.templateId) {
            const { templateId } = uiAction.payload as { templateId: string };
            
            logger.debug(`[UiActionHandler] TEMPLATE_UPDATED for ${templateId}`);
            
            // Revalidate the template and its composed form (what renders). No data argument: even
            // `undefined` would empty the cache, closing the open inspector until the refetch lands.
            Promise.all([mutate(templateKey(templateId)), mutate(composedKey(templateId))]).then(([freshData]) => {
              logger.debug(`[UiActionHandler] Fresh template data received:`, freshData);

              // Curri replaced the template: its new values are the editor's baseline. An open
              // template workspace re-applies any style edit of the user's still waiting to save.
              // Without a document in the store nothing is open, and the next open reads the fresh cache.
              const editing = useDocumentEditingStore.getState();
              if (freshData && editing.getDocumentState(templateId)) {
                logger.debug(`[UiActionHandler] Refreshing document editing store for ${templateId}`);
                editing.refreshDocument(templateId, freshData, { rebase: true });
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
        case "QUOTA_WARNING":
          if (uiAction.payload) {
            const { message } = uiAction.payload as {
              message?: string;
            };
            // Use the message from backend which is already user-friendly
            showSnackbar(message || tRef.current("highDemand"), "warning");
            return true;
          }
          break;
        case "TODOS_UPDATED":
          if (uiAction.payload && typeof uiAction.payload.sessionId === "string") {
            const { sessionId: updatedSessionId } = uiAction.payload;
            
            logger.debug(
              `[UiActionHandler] TODOS_UPDATED for session ${updatedSessionId} - refetching todos`
            );
            
            // Fetch fresh todos from the API and update the chat store
            getSessionTodos(updatedSessionId)
              .then((todos) => {
                logger.debug(
                  `[UiActionHandler] Fetched ${todos.length} todos for session ${updatedSessionId}`
                );
                
                // Update the chat store with fresh todos
                // This will trigger a re-render of the TodoPanel
                useChatStore.getState().updateTodosFromApi(updatedSessionId, todos);
              })
              .catch((error) => {
                logger.error(
                  `[UiActionHandler] Error fetching todos for session ${updatedSessionId}:`,
                  error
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
    [router, showSnackbar, batchCvSectionUpdate, sessionId]
  );

  return { processUiAction };
};
