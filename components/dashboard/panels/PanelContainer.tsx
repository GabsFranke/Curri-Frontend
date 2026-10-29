"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Box } from "@mui/material";
import { PanelConfig } from "./types/panel.types";
import PanelDrawer from "./PanelDrawer";
import PanelButtonStrip from "./PanelButtonStrip";
import CVGeneratorPanel from "./panels/CVGeneratorPanel";
import CVListPanel from "./panels/CVListPanel";
import CVTemplatesPanel from "./panels/CVTemplatesPanel";
import StyleEditorPanelWrapper from "./panels/StyleEditorPanelWrapper";
import FormatPaintIcon from "@mui/icons-material/FormatPaint";
import PostAddIcon from "@mui/icons-material/PostAdd";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import PaletteIcon from "@mui/icons-material/Palette";

const panelConfigs: PanelConfig[] = [
  {
    id: "cv-generator",
    title: "CV Generator",
    icon: PostAddIcon,
    component: CVGeneratorPanel,
    buttonText: "Generator",
    width: 400,
  },
  {
    id: "cv-lists",
    title: "CV List",
    icon: FormatListBulletedIcon,
    component: CVListPanel,
    buttonText: "CV List",
    width: 400,
  },
  {
    id: "cv-templates",
    title: "CV Templates",
    icon: FormatPaintIcon,
    component: CVTemplatesPanel,
    buttonText: "Templates",
    width: 400,
  },
  {
    id: "style-editor",
    title: "Style Editor",
    icon: PaletteIcon,
    component: StyleEditorPanelWrapper,
    buttonText: "Style Editor",
    width: 400,
  },
];

const PanelContainer = () => {
  // A CV's style is its workspace's Design tab; templates keep the Style
  // Editor panel until they get their own workspace.
  const isTemplatePage = (usePathname() ?? "").startsWith("/dashboard/cv-templates/");
  const panels = panelConfigs.filter((panel) => panel.id !== "style-editor" || isTemplatePage);

  return (
    <Box
      className="panel-container"
      sx={{
        display: "flex",
        position: "relative",
        maxWidth: "100%",
      }}
    >
      <PanelButtonStrip panels={panels} />
      {panels.map((panel) => {
        const Component = panel.component;
        return (
          <PanelDrawer
            key={panel.id}
            panelId={panel.id}
            title={panel.title}
            width={panel.width}
          >
            <Component />
          </PanelDrawer>
        );
      })}
    </Box>
  );
};

export default PanelContainer;
