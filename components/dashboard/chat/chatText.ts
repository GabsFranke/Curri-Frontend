import { createTranslator, type useTranslations } from "next-intl";
import chat from "@/messages/en/chat.json";

/** The chat's translator: what `useTranslations("chat")` returns. */
export type ChatTranslator = ReturnType<typeof useTranslations<"chat">>;

/**
 * The English translator, for code that lays out chat text outside a component and is not given one
 * (the sample chats, the run status). Pass the site's own `useTranslations("chat")` to follow the locale.
 */
export const englishChat: ChatTranslator = createTranslator({ locale: "en", messages: { chat }, namespace: "chat" });
