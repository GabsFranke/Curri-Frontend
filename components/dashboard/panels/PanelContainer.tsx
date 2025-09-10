"use client";

import React from "react";
import { Box } from "@mui/material";
import { PanelConfig } from "./types/panel.types";
import PanelDrawer from "./PanelDrawer";
import PanelButtonStrip from "./PanelButtonStrip";
import CVGeneratorPanel from "./panels/CVGeneratorPanel";
import CVListPanel from "./panels/CVListPanel";
import CVTemplatesPanel from "./panels/CVTemplatesPanel";
import CVEditorPanelWrapper from "./panels/CVEditorPanelWrapper";
import TemplateEditorPanelWrapper from "./TemplateEditorPanelWrapper";
import FormatPaintIcon from "@mui/icons-material/FormatPaint";
import PostAddIcon from "@mui/icons-material/PostAdd";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import EditIcon from "@mui/icons-material/Edit";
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
    id: "cv-editor",
    title: "CV Editor",
    icon: EditIcon,
    component: CVEditorPanelWrapper,
    buttonText: "CV Editor",
    width: 450,
  },
  {
    id: "template-editor",
    title: "Template Editor",
    icon: PaletteIcon,
    component: TemplateEditorPanelWrapper,
    buttonText: "Template Editor",
    width: 500,
  },
];

const PanelContainer = () => {
  return (
    <Box
      sx={{
        display: "flex",
        position: "relative",
        maxWidth: "100%",
      }}
    >
      <PanelButtonStrip panels={panelConfigs} />
      {panelConfigs.map((panel) => (
        <PanelDrawer
          key={panel.id}
          panelId={panel.id}
          title={panel.title}
          width={panel.width}
        >
          <panel.component />
        </PanelDrawer>
      ))}
    </Box>
  );
};

export default PanelContainer;
