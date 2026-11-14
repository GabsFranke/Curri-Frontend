import type en from "./messages/en";

// Message keys are checked: `useTranslations("cv")` then `t("toolbar.download")` must name a key of
// messages/en/cv.json, and a placeholder the message uses must be passed.
declare module "next-intl" {
  interface AppConfig {
    Messages: typeof en;
  }
}
