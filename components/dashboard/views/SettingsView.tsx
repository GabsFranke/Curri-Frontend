"use client";

import React from "react";
import Box from "@mui/material/Box";
import PageHeader from "@/components/ui/PageHeader";
import Page from "@/components/ui/patterns/Page";
import SettingsSection from "@/components/ui/SettingsSection";
import ThemePicker from "../settings/ThemePicker";
import ModelChoice from "../settings/ModelChoice";
import AdvancedModeToggle from "../settings/AdvancedModeToggle";
import TutorialReset from "../settings/TutorialReset";
import DataExport from "../settings/DataExport";
import AccountDeletion from "../settings/AccountDeletion";
import CookiePreferences from "../settings/CookiePreferences";

/** Settings: appearance, the model, advanced mode, the tutorial, and privacy and data. */
const SettingsView = () => {
  return (
    <Box sx={{ height: "100%", overflow: "auto", bgcolor: "background.default" }}>
      <Page>
        <PageHeader title="Settings" description="Appearance, models and account." />

        <SettingsSection
          id="appearance"
          title="Appearance"
          description="Each theme is one main colour, a tint of it, and greys."
        >
          <ThemePicker />
        </SettingsSection>

        <SettingsSection
          id="model"
          title="AI model"
          description="Curri works at three levels. Your default runs every new chat and anything that starts Curri for you: tailoring a CV, importing a profile, a new template, Ask Curri. To change one chat, use the options button by its message box."
        >
          <ModelChoice />
        </SettingsSection>

        <SettingsSection id="interface" title="Interface preferences" description="Customize your experience.">
          <Box>
            <AdvancedModeToggle />
          </Box>
        </SettingsSection>

        <SettingsSection
          id="tutorial"
          title="Tutorial and onboarding"
          description="Manage your tutorial progress and restart the onboarding experience."
        >
          <Box>
            <TutorialReset />
          </Box>
        </SettingsSection>

        <SettingsSection id="privacy" title="Privacy and data" description="Manage your personal data and account.">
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
