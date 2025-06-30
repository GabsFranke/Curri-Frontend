import React from "react";
import { Drawer, Box, IconButton, Typography, useTheme } from "@mui/material";
import { ChevronLeft } from "@mui/icons-material";
import { usePanelStore } from "@/store/panelStore";

interface PanelDrawerProps {
  panelId: string;
  title: string;
  width: number;
  children: React.ReactNode;
}

const PanelDrawer: React.FC<PanelDrawerProps> = ({
  panelId,
  title,
  width,
  children,
}) => {
  const theme = useTheme();
  const { isPanelOpen, togglePanel } = usePanelStore();
  const open = isPanelOpen(panelId);

  return (
    <Drawer
      variant="persistent"
      anchor="left"
      open={open}
      sx={{
        width: open ? width : 0,
        flexShrink: 0,
        zIndex: theme.zIndex.drawer,
        "& .MuiDrawer-paper": {
          width: width,
          boxSizing: "border-box",
          height: "100%",
          position: "relative",
          border: "none",
          borderRight: 1,
          borderColor: "divider",
          transition: theme.transitions.create("width", {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
          }),
          overflowX: "hidden",
        },
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          p: 1.5,
          borderBottom: 1,
          borderColor: "divider",
          minHeight: 64,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        <IconButton onClick={() => togglePanel(panelId)} size="small">
          <ChevronLeft />
        </IconButton>
      </Box>
      <Box sx={{ flexGrow: 1, overflow: "auto" }}>{children}</Box>
    </Drawer>
  );
};

export default PanelDrawer;
