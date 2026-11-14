import { createTranslator } from "next-intl";
import en from "@/messages/en";
import type { ApplicationsT } from "../applicationsT";

/** The English translator of the applications messages, for tests of the helpers that write text. */
export const t = createTranslator({ locale: "en", messages: en, namespace: "app.applications" }) as unknown as ApplicationsT;
