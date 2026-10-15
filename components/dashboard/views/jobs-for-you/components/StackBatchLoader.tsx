"use client";

import { useEffect } from "react";
import type { FeedQuery } from "@/types/jobs.types";
import type { StackBatchSnapshot } from "../hooks/useFeedStacks";
import { feedKey, useStackBatch } from "../hooks/useJobsFeed";

export interface StackBatchLoaderProps {
  /** The batch's `GET feed` query (`stackBatchQuery`). */
  query: FeedQuery;
  /** Called with the batch's page or failure as it changes, and with null when the loader unmounts. */
  onChange: (id: string, batch: StackBatchSnapshot | null) => void;
}

/**
 * Keeps one batch of a stack's jobs loaded while mounted (a feed page under
 * its feed SWR key, so the state patches and revalidations reach it) and
 * reports it to `useFeedStacks`. Renders nothing.
 */
export default function StackBatchLoader({ query, onChange }: StackBatchLoaderProps) {
  const id = feedKey(query)[1];
  const { data, error, isValidating } = useStackBatch(query);
  const failed = data === undefined && error !== undefined && !isValidating;

  useEffect(() => onChange(id, { data, failed }), [id, data, failed, onChange]);
  useEffect(() => () => onChange(id, null), [id, onChange]);

  return null;
}
