import React from "react";
import { useCvViewStore } from "@/store/cvViewStore";
import { Box, Tabs } from "@mui/material";
import CVTab from "./CVTab";

const CVTabs: React.FC = () => {
  const { openCvIds, focusedCvId, setFocusedCvId, closeCvTab } =
    useCvViewStore();

  const handleChange = (event: React.SyntheticEvent, newValue: string) => {
    setFocusedCvId(newValue);
  };

  return (
    <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
      <Tabs
        value={focusedCvId || false}
        onChange={handleChange}
        aria-label="CV tabs"
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
      >
        {openCvIds.map((cvId) => (
          <CVTab key={cvId} cvId={cvId} value={cvId} onClose={closeCvTab} />
        ))}
      </Tabs>
    </Box>
  );
};

export default CVTabs;
