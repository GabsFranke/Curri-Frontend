import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { unstable_serialize, useSWRConfig } from "swr";
import { useSnackbar } from "@/hooks/useSnackbar";
import { getPosting } from "@/lib/api/jobs";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import { MAX_CONTEXT_ITEMS, useChatContextStore } from "@/store/chatContextStore";
import { useUiStore } from "@/store/uiStore";
import type { FeedItem } from "@/types/jobs.types";
import { postingDetailKey } from "./usePostingDetail";

/** The latest Add to Chat press on any job: the last press wins. */
let latestAdd = 0;

export interface AddJobToChatOptions {
  /** After the job was added and the chat opened (the drawer closes, so the chat shows). */
  onAdded?: () => void;
}

/**
 * "Add to Chat" for one job, like the CV cards': the job becomes the chat's
 * context (`addJobToContext`, the four fields the tailoring flow sends), the
 * chat panel opens, and a snackbar says so ("Added "Title" to chat
 * context"). The context carries the job's full text: the description the
 * user pasted, else the posting's full description, from the cached detail
 * when the drawer loaded it, else read once (`getPosting`) and cached for a
 * drawer opened next. A feed card's snippet is never sent. While reading,
 * `adding` is true and further clicks are ignored; a failure says so in a
 * snackbar and adds nothing; so does a chat already at its item cap (the chat
 * opens, the snackbar says so, `onAdded` is not called). The last press wins: a read that ends after a
 * later press (on any job) adds nothing and says nothing.
 */
export function useAddJobToChat(item: FeedItem, { onAdded }: AddJobToChatOptions = {}) {
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  const tContext = useTranslations("app.chatContext");
  // `add` keeps its identity: it reads the latest words from here.
  const wordsRef = useRef({ t, text, tContext });
  wordsRef.current = { t, text, tContext };
  const { cache, mutate } = useSWRConfig();
  const addJobToContext = useChatContextStore((state) => state.addJobToContext);
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const { showSnackbar } = useSnackbar();
  const [adding, setAdding] = useState(false);
  const addingRef = useRef(false);

  const add = useCallback(async () => {
    if (addingRef.current) return;
    const ticket = ++latestAdd;
    const key = postingDetailKey(item.postingId);
    let detail = cache.get(unstable_serialize(key))?.data as FeedItem | undefined;
    // Only a loaded detail has the full text (its `customDescription` is set, even when null).
    if (detail?.customDescription === undefined) {
      addingRef.current = true;
      setAdding(true);
      try {
        detail = await getPosting(item.postingId);
        void mutate(key, detail, { revalidate: false });
      } catch (err) {
        if (ticket === latestAdd) showSnackbar(
            getJobsErrorMessage(err, wordsRef.current.t("addJobToChat.failed"), wordsRef.current.text),
            "error"
          );
        return;
      } finally {
        addingRef.current = false;
        setAdding(false);
      }
      // A later press won while this one read the posting.
      if (ticket !== latestAdd) return;
    }
    const { job } = detail;
    const { t: words, tContext: contextWords } = wordsRef.current;
    const added = addJobToContext(
      {
        jobTitle: job.title || undefined,
        companyName: job.company || undefined,
        jobDescription: detail.customDescription || job.description,
        jobPostUrl: job.url || undefined,
      },
      contextWords("job")
    );
    setChatDrawerOpen(true);
    if (!added) {
      showSnackbar(contextWords("full", { max: MAX_CONTEXT_ITEMS }), "warning");
      return;
    }
    showSnackbar(words("addJobToChat.added", { title: job.title || job.company || words("addJobToChat.job") }), "success");
    onAdded?.();
  }, [item.postingId, cache, mutate, addJobToContext, setChatDrawerOpen, showSnackbar, onAdded]);

  return { adding, add };
}
