/** One file attached to a user's chat message, as the message's metadata holds it. */
export interface ChatAttachment {
  type: "image" | "pdf";
  filename: string;
  mimeType: string;
  /** Empty while the message is optimistic: the file is not stored yet. */
  storageKey: string;
  size: number;
  /** Temporary blob URL for optimistic display. */
  tempUrl?: string;
}

/**
 * Every attachment of a message: `metadata.attachments`, or for a message
 * stored before there were several, its single `metadata.attachment`.
 */
export function attachmentsOf(metadata: Record<string, unknown> | null | undefined): ChatAttachment[] {
  if (!metadata) return [];
  const many = metadata.attachments;
  if (Array.isArray(many)) return many as ChatAttachment[];
  return metadata.attachment ? [metadata.attachment as ChatAttachment] : [];
}

/**
 * The attachments an optimistic message shows before the server has stored
 * the files: a local preview (object URL) of each one. The previews stay
 * with the message, like a single file sent from the chat input, so a chat
 * switch remounting the message still shows them; `UserMessage` frees one
 * once the stored attachment takes over.
 */
export function localAttachments(files: File[]): ChatAttachment[] {
  return files.map((file) => ({
    type: file.type.startsWith("image/") ? "image" : "pdf",
    filename: file.name,
    mimeType: file.type,
    storageKey: "",
    size: file.size,
    tempUrl: URL.createObjectURL(file),
  }));
}
