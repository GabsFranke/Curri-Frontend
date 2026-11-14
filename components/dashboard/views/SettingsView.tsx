"use client";

import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import { routing } from "@/i18n/routing";
import PageHeader from "@/components/ui/PageHeader";
import Page from "@/components/ui/patterns/Page";
import SettingsSection from "@/components/ui/SettingsSection";
import ThemePicker from "../settings/ThemePicker";
import LanguageChoice from "../settings/LanguageChoice";
import ModelChoice from "../settings/ModelChoice";
import AdvancedModeToggle from "../settings/AdvancedModeToggle";
import TutorialReset from "../settings/TutorialReset";
import DataExport from "../settings/DataExport";
import AccountDeletion from "../settings/AccountDeletion";
import CookiePreferences from "../settings/CookiePreferences";

/** Settings: appearance, the language (with more than one live), the model, advanced mode, the tutorial, and privacy and data. */
const SettingsView = () => {
  const t = useTranslations("app.settingsPage");
  return (
    <Box sx={{ height: "100%", overflow: "auto", bgcolor: "background.default" }}>
      <Page>
        <PageHeader title={t("title")} description={t("description")} />

        <SettingsSection
          id="appearance"
          title={t("appearance.title")}
          description={t("appearance.description")}
        >
          <ThemePicker />
        </SettingsSection>

        {routing.locales.length > 1 && (
          <SettingsSection id="language" title={t("language.title")} description={t("language.description")}>
            <LanguageChoice />
          </SettingsSection>
        )}

        <SettingsSection
          id="model"
          title={t("model.title")}
          description={t("model.description")}
        >
          <ModelChoice />
        </SettingsSection>

        <SettingsSection id="interface" title={t("interface.title")} description={t("interface.description")}>
          <Box>
            <AdvancedModeToggle />
          </Box>
        </SettingsSection>

        <SettingsSection
          id="tutorial"
          title={t("tutorial.title")}
          description={t("tutorial.description")}
        >
          <Box>
            <TutorialReset />
          </Box>
        </SettingsSection>

        <SettingsSection id="privacy" title={t("privacy.title")} description={t("privacy.description")}>
          <Box>
            <DataExport />
            <CookiePreferences />
            <AccountDeletion />
          </Box>
        </SettingsSection>
      </Page>
    </Box>
  );
};

export default SettingsView;
