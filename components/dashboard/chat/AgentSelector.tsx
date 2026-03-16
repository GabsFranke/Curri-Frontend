"use client";

import React, { useEffect, useState, useRef } from "react";
import {
  MenuItem,
  Box,
  Typography,
  Chip,
  Collapse,
  Paper,
  Popper,
  ClickAwayListener,
  MenuList,
  Button,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  Check as CheckIcon,
} from "@mui/icons-material";
import { useTheme } from "@mui/material/styles";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { useChatStore } from "@/store/chatStore";
import { getAvailableAgents } from "@/lib/api/agent";
import { AgentMetadata } from "@/types/agent.types";
import logger from "@/lib/logger";

interface GroupedAgents {
  supervisor: AgentMetadata[];
  coordinators: AgentMetadata[];
  specialists: {
    application: AgentMetadata[];
    profile: AgentMetadata[];
    design: AgentMetadata[];
  };
}

interface AgentSelectorProps {
  disabled?: boolean;
  sessionId?: string;
}

interface CategoryHeaderProps {
  label: string;
  isExpanded: boolean;
  onClick: () => void;
  showRecommended?: boolean;
}

const CategoryHeader: React.FC<CategoryHeaderProps> = ({ label, isExpanded, onClick, showRecommended = false }) => {
  const theme = useTheme();
  
  return (
    <MenuItem
      onClick={onClick}
      sx={{
        py: 0.75,
        px: 1.5,
        justifyContent: "space-between",
        backgroundColor: theme.palette.action.hover,
        "&:hover": {
          backgroundColor: theme.palette.action.selected,
        },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        <Typography
          variant="caption"
          color="text.secondary"
          fontWeight={600}
          fontSize="0.7rem"
          letterSpacing="0.5px"
        >
          {label}
        </Typography>
        {showRecommended && (
          <Chip
            label="Recommended"
            size="small"
            sx={{
              height: 16,
              fontSize: "0.625rem",
              fontWeight: 500,
              backgroundColor: theme.palette.primary.main + "20",
              color: theme.palette.primary.main,
              "& .MuiChip-label": {
                px: 0.75,
                py: 0,
              },
            }}
          />
        )}
      </Box>
      <ExpandMoreIcon
        fontSize="small"
        sx={{
          color: "text.secondary",
          transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
          transition: "transform 0.2s",
        }}
      />
    </MenuItem>
  );
};

export const AgentSelector: React.FC<AgentSelectorProps> = ({ disabled = false, sessionId }) => {
  const theme = useTheme();
  const { selectedAgent: globalSelectedAgent, setSelectedAgent: setGlobalSelectedAgent } = useUserSettingsStore();
  
  // Get the active agent for the current session from chat store
  const sessionActiveAgent = useChatStore((state) => 
    sessionId && state.sessions[sessionId] ? state.sessions[sessionId].activeAgentId : null
  );
  const setActiveAgentId = useChatStore((state) => state.setActiveAgentId);
  const loadPersistedSessionAgent = useChatStore((state) => state.loadPersistedSessionAgent);
  
  // Use session's active agent if available, otherwise fall back to global preference
  const selectedAgent = sessionActiveAgent || globalSelectedAgent;
  
  const handleAgentChange = (agentId: string) => {
    // Update global preference
    setGlobalSelectedAgent(agentId);
    // Also update the current session's active agent if we have a sessionId
    if (sessionId) {
      setActiveAgentId(sessionId, agentId);
    }
  };
  
  const [open, setOpen] = useState(false);
  const [agents, setAgents] = useState<GroupedAgents>({
    supervisor: [],
    coordinators: [],
    specialists: {
      application: [],
      profile: [],
      design: [],
    },
  });
  const [error, setError] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<
    "coordinators" | "application" | "profile" | "design" | null
  >("coordinators");
  const anchorRef = useRef<HTMLButtonElement>(null);

  // Load persisted agent selection on mount
  useEffect(() => {
    if (sessionId && !sessionActiveAgent) {
      const persistedAgent = loadPersistedSessionAgent(sessionId);
      if (persistedAgent) {
        setActiveAgentId(sessionId, persistedAgent);
        logger.debug(
          `[AgentSelector] Restored persisted agent ${persistedAgent} for session ${sessionId}`
        );
      }
    }
  }, [sessionId, sessionActiveAgent, loadPersistedSessionAgent, setActiveAgentId]);

  useEffect(() => {
    let isMounted = true;
    
    const fetchAgents = async () => {
      try {
        const response = await getAvailableAgents();
        
        if (!isMounted) return;
        
        const grouped: GroupedAgents = {
          supervisor: [],
          coordinators: [],
          specialists: {
            application: [],
            profile: [],
            design: [],
          },
        };

        response.agents.forEach((agent) => {
          if (agent.tier === "supervisor") {
            grouped.supervisor.push(agent);
          } else if (agent.tier === "coordinator") {
            grouped.coordinators.push(agent);
          } else if (agent.tier === "specialist" && agent.domain) {
            grouped.specialists[agent.domain].push(agent);
          }
        });

        setAgents(grouped);
        setError(null);
      } catch (error) {
        logger.error("[AgentSelector] Failed to fetch agents", error);
        if (isMounted) {
          setError("Failed to load agents. Using default selection.");
        }
      }
    };

    fetchAgents();
    
    return () => {
      isMounted = false;
    };
  }, []);

  const toggleSection = (section: "coordinators" | "application" | "profile" | "design") => {
    setExpandedSection((prev) => (prev === section ? null : section));
  };

  const handleClose = (event: Event | React.SyntheticEvent) => {
    if (
      anchorRef.current &&
      anchorRef.current.contains(event.target as HTMLElement)
    ) {
      return;
    }
    setOpen(false);
  };

  const handleAgentSelect = (agentId: string) => {
    handleAgentChange(agentId);
    setOpen(false);
  };

  // Find current agent details
  const getCurrentAgentDisplay = () => {
    if (selectedAgent === "auto") {
      return { icon: "🤖", name: "Auto" };
    }

    const allAgents = [
      ...agents.coordinators,
      ...agents.specialists.application,
      ...agents.specialists.profile,
      ...agents.specialists.design,
    ];

    const agent = allAgents.find((a) => a.id === selectedAgent);
    return agent ? { icon: agent.icon, name: agent.name } : { icon: "🤖", name: "Auto" };
  };

  const currentDisplay = getCurrentAgentDisplay();

  // Don't hide the component while loading - show current selection
  // The dropdown will be populated once agents are loaded
  if (error) {
    logger.warn("[AgentSelector] Displaying with error state:", error);
  }

  return (
    <>
      <Button
        ref={anchorRef}
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled}
        aria-controls={open ? "agent-menu" : undefined}
        aria-haspopup="true"
        aria-expanded={open ? "true" : undefined}
        sx={{
          p: 0,
          m: 0,
          minWidth: "auto",
          "&:hover": {
            backgroundColor: "transparent",
          },
        }}
      >
        <Chip
          label={
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <Typography component="span" fontSize="0.875rem">
                {currentDisplay.icon}
              </Typography>
              <Typography component="span" variant="body2">
                {currentDisplay.name}
              </Typography>
            </Box>
          }
          size="small"
          variant="outlined"
          sx={{
            height: 24,
            fontSize: "0.75rem",
            borderColor: "transparent",
            borderRadius: theme.spacing(0.5),
            backgroundColor: theme.palette.action.selected,
            "&:hover": {
              borderColor: theme.palette.primary.dark,
            },
          }}
        />
      </Button>

      <Popper
        open={open}
        anchorEl={anchorRef.current}
        placement="top-start"
        modifiers={[
          {
            name: "flip",
            enabled: true,
            options: {
              fallbackPlacements: ["top-end", "bottom-start", "bottom-end"],
            },
          },
          {
            name: "preventOverflow",
            enabled: true,
            options: {
              boundary: "viewport",
              padding: 8,
            },
          },
          { name: "offset", options: { offset: [0, 8] } },
        ]}
        sx={{ zIndex: 1300 }}
      >
        <Paper
          sx={{
            width: 400,
            maxHeight: 560,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <ClickAwayListener onClickAway={handleClose}>
            <MenuList
              id="agent-menu"
              sx={{ 
                py: 0.5, 
                flex: 1, 
                overflowY: "auto",
                overflowX: "hidden",
                "&::-webkit-scrollbar": {
                  width: "8px",
                },
                "&::-webkit-scrollbar-track": {
                  backgroundColor: "transparent",
                },
                "&::-webkit-scrollbar-thumb": {
                  backgroundColor: theme.palette.action.hover,
                  borderRadius: "4px",
                  "&:hover": {
                    backgroundColor: theme.palette.action.selected,
                  },
                },
              }}
            >
              {/* Auto (Supervisor) Option */}
              <MenuItem
                onClick={() => handleAgentSelect("auto")}
                sx={{
                  py: 1.5,
                  px: 2,
                  backgroundColor: selectedAgent === "auto" 
                    ? theme.palette.primary.main + "15"
                    : "transparent",
                  "&:hover": {
                    backgroundColor: selectedAgent === "auto"
                      ? theme.palette.primary.main + "20"
                      : theme.palette.action.hover,
                  },
                }}
              >
                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, width: "100%" }}>
                  <Typography fontSize="1.5rem" sx={{ mt: 0.25 }}>🤖</Typography>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={500}>
                      Auto (Supervisor)
                    </Typography>
                    <Typography 
                      variant="caption" 
                      color="text.secondary" 
                      sx={{ 
                        display: "block",
                        lineHeight: 1.4,
                        mt: 0.25,
                      }}
                    >
                      Let the supervisor decide
                    </Typography>
                  </Box>
                  {selectedAgent === "auto" && (
                    <CheckIcon fontSize="small" sx={{ color: theme.palette.primary.main, flexShrink: 0, mt: 0.5 }} />
                  )}
                </Box>
              </MenuItem>

              {/* Coordinators Section */}
              {agents.coordinators.length > 0 && [
                <CategoryHeader
                  key="coordinators-header"
                  label="COORDINATORS"
                  isExpanded={expandedSection === "coordinators"}
                  onClick={() => toggleSection("coordinators")}
                  showRecommended={true}
                />,
                <Collapse key="coordinators-collapse" in={expandedSection === "coordinators"} timeout="auto" unmountOnExit>
                  {agents.coordinators.map((agent) => (
                    <MenuItem
                      key={agent.id}
                      onClick={() => handleAgentSelect(agent.id)}
                      sx={{
                        py: 1.5,
                        px: 2,
                        backgroundColor: selectedAgent === agent.id
                          ? theme.palette.primary.main + "15"
                          : "transparent",
                        "&:hover": {
                          backgroundColor: selectedAgent === agent.id
                            ? theme.palette.primary.main + "20"
                            : theme.palette.action.hover,
                        },
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, width: "100%" }}>
                        <Typography fontSize="1.5rem" sx={{ mt: 0.25 }}>{agent.icon}</Typography>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={500}>
                            {agent.name}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              display: "block",
                              lineHeight: 1.4,
                              mt: 0.25,
                            }}
                          >
                            {agent.description}
                          </Typography>
                        </Box>
                        {selectedAgent === agent.id && (
                          <CheckIcon fontSize="small" sx={{ color: theme.palette.primary.main, flexShrink: 0, mt: 0.5 }} />
                        )}
                      </Box>
                    </MenuItem>
                  ))}
                </Collapse>
              ]}

              {/* Application Specialists Section */}
              {agents.specialists.application.length > 0 && [
                <CategoryHeader
                  key="application-header"
                  label="APPLICATION SPECIALISTS"
                  isExpanded={expandedSection === "application"}
                  onClick={() => toggleSection("application")}
                />,
                <Collapse key="application-collapse" in={expandedSection === "application"} timeout="auto" unmountOnExit>
                  {agents.specialists.application.map((agent) => (
                    <MenuItem
                      key={agent.id}
                      onClick={() => handleAgentSelect(agent.id)}
                      sx={{
                        py: 1.5,
                        px: 2,
                        backgroundColor: selectedAgent === agent.id
                          ? theme.palette.mode === "dark"
                            ? "rgba(251, 191, 36, 0.15)"
                            : "rgba(251, 191, 36, 0.1)"
                          : "transparent",
                        "&:hover": {
                          backgroundColor: selectedAgent === agent.id
                            ? theme.palette.mode === "dark"
                              ? "rgba(251, 191, 36, 0.2)"
                              : "rgba(251, 191, 36, 0.15)"
                            : theme.palette.action.hover,
                        },
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, width: "100%" }}>
                        <Typography fontSize="1.5rem" sx={{ mt: 0.25 }}>{agent.icon}</Typography>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={500}>
                            {agent.name}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              display: "block",
                              lineHeight: 1.4,
                              mt: 0.25,
                            }}
                          >
                            {agent.description}
                          </Typography>
                        </Box>
                        {selectedAgent === agent.id && (
                          <CheckIcon fontSize="small" sx={{ color: theme.palette.primary.main, flexShrink: 0, mt: 0.5 }} />
                        )}
                      </Box>
                    </MenuItem>
                  ))}
                </Collapse>
              ]}

              {/* Profile Specialists Section */}
              {agents.specialists.profile.length > 0 && [
                <CategoryHeader
                  key="profile-header"
                  label="PROFILE SPECIALISTS"
                  isExpanded={expandedSection === "profile"}
                  onClick={() => toggleSection("profile")}
                />,
                <Collapse key="profile-collapse" in={expandedSection === "profile"} timeout="auto" unmountOnExit>
                  {agents.specialists.profile.map((agent) => (
                    <MenuItem
                      key={agent.id}
                      onClick={() => handleAgentSelect(agent.id)}
                      sx={{
                        py: 1.5,
                        px: 2,
                        backgroundColor: selectedAgent === agent.id
                          ? theme.palette.primary.main + "15"
                          : "transparent",
                        "&:hover": {
                          backgroundColor: selectedAgent === agent.id
                            ? theme.palette.primary.main + "20"
                            : theme.palette.action.hover,
                        },
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, width: "100%" }}>
                        <Typography fontSize="1.5rem" sx={{ mt: 0.25 }}>{agent.icon}</Typography>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={500}>
                            {agent.name}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              display: "block",
                              lineHeight: 1.4,
                              mt: 0.25,
                            }}
                          >
                            {agent.description}
                          </Typography>
                        </Box>
                        {selectedAgent === agent.id && (
                          <CheckIcon fontSize="small" sx={{ color: theme.palette.primary.main, flexShrink: 0, mt: 0.5 }} />
                        )}
                      </Box>
                    </MenuItem>
                  ))}
                </Collapse>
              ]}

              {/* Design Specialists Section */}
              {agents.specialists.design.length > 0 && [
                <CategoryHeader
                  key="design-header"
                  label="DESIGN SPECIALISTS"
                  isExpanded={expandedSection === "design"}
                  onClick={() => toggleSection("design")}
                />,
                <Collapse key="design-collapse" in={expandedSection === "design"} timeout="auto" unmountOnExit>
                  {agents.specialists.design.map((agent) => (
                    <MenuItem
                      key={agent.id}
                      onClick={() => handleAgentSelect(agent.id)}
                      sx={{
                        py: 1.5,
                        px: 2,
                        backgroundColor: selectedAgent === agent.id
                          ? theme.palette.primary.main + "15"
                          : "transparent",
                        "&:hover": {
                          backgroundColor: selectedAgent === agent.id
                            ? theme.palette.primary.main + "20"
                            : theme.palette.action.hover,
                        },
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, width: "100%" }}>
                        <Typography fontSize="1.5rem" sx={{ mt: 0.25 }}>{agent.icon}</Typography>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={500}>
                            {agent.name}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              display: "block",
                              lineHeight: 1.4,
                              mt: 0.25,
                            }}
                          >
                            {agent.description}
                          </Typography>
                        </Box>
                        {selectedAgent === agent.id && (
                          <CheckIcon fontSize="small" sx={{ color: theme.palette.primary.main, flexShrink: 0, mt: 0.5 }} />
                        )}
                      </Box>
                    </MenuItem>
                  ))}
                </Collapse>
              ]}
            </MenuList>
          </ClickAwayListener>
        </Paper>
      </Popper>
    </>
  );
};
