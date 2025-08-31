"use client";

import React from "react";
import { Box } from "@mui/material";
import { PanelConfig } from "./types/panel.types";
import PanelDrawer from "./PanelDrawer";
import PanelButtonStrip from "./PanelButtonStrip";
import CVGeneratorPanel from "./panels/CVGeneratorPanel";
import CVListPanel from "./panels/CVListPanel";
import CVTemplatesPanel from "./panels/CVTemplatesPanel";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import DescriptionIcon from "@mui/icons-material/Description";
import StyleIcon from "@mui/icons-material/Style";

const panelConfigs: PanelConfig[] = [
  {
    id: "cv-generator",
    title: "CV Generator",
    icon: AutoFixHighIcon,
    component: CVGeneratorPanel,
    buttonText: "Generator",
    width: 400,
  },
  {
    id: "cv-lists",
    title: "My CVs",
    icon: DescriptionIcon,
    component: CVListPanel,
    buttonText: "My CVs",
    width: 400,
  },
  {
    id: "cv-templates",
    title: "CV Templates",
    icon: StyleIcon,
    component: CVTemplatesPanel,
    buttonText: "Templates",
    width: 400,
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
