/**
 * TutorialDebugPanel - Development tool for testing tutorial flow
 * Only renders in development mode
 */

import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  IconButton,
  Collapse,
  Divider,
  Stack,
  Switch,
  FormControlLabel,
} from '@mui/material';
import {
  BugReport as BugIcon,
  Close as CloseIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { useTutorialStore } from '@/store/tutorial/tutorialStore';
import { TutorialStep } from '@/types/tutorial.types';

const TutorialDebugPanel: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  
  const {
    currentStep,
    isModalOpen,
    isTourActive,
    activeTour,
    devMode,
    mockUserData,
    setStep,
    closeModal,
    startTour,
    completeTour,
    skipTutorial,
    resetTutorial,
    setDevMode,
    setMockUserData,
  } = useTutorialStore();

  // Force open modal (bypasses store checks)
  const forceOpenModal = () => {
    useTutorialStore.setState({ isModalOpen: true });
  };

  // Handle step change with appropriate mock data
  const handleStepChange = (step: TutorialStep) => {
    if (!devMode) {
      setStep(step);
      return;
    }

    // Set appropriate mock data based on step
    let mockData = { hasCredits: true, hasProfile: true, creditBalance: 100 };
    
    if (step === 'needs_credits') {
      mockData = { hasCredits: false, hasProfile: false, creditBalance: 0 };
    } else if (step === 'needs_import') {
      mockData = { hasCredits: true, hasProfile: false, creditBalance: 100 };
    }

    useTutorialStore.setState({
      currentStep: step,
      isModalOpen: step !== 'importing' && step !== 'complete' && step !== 'skipped',
      isTourActive: step === 'importing',
      activeTour: step === 'importing' ? 'onboarding' : null,
      mockUserData: mockData,
    });
  };

  // Only render in development
  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  const steps: TutorialStep[] = [
    'welcome',
    'needs_credits',
    'needs_import',
    'ready_for_tour',
    'importing',
    'complete',
    'skipped',
  ];

  return (
    <>
      {/* Floating toggle button */}
      {!isOpen && (
        <IconButton
          onClick={() => setIsOpen(true)}
          sx={{
            position: 'fixed',
            bottom: 16,
            right: 16,
            zIndex: 9999,
            backgroundColor: 'warning.main',
            color: 'warning.contrastText',
            '&:hover': {
              backgroundColor: 'warning.dark',
            },
            boxShadow: 3,
          }}
        >
          <BugIcon />
        </IconButton>
      )}

      {/* Debug panel */}
      <Collapse in={isOpen}>
        <Paper
          sx={{
            position: 'fixed',
            bottom: 16,
            right: 16,
            width: 320,
            maxHeight: '80vh',
            overflow: 'auto',
            zIndex: 9999,
            p: 2,
            boxShadow: 6,
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <BugIcon fontSize="small" />
              Tutorial Debug
            </Typography>
            <IconButton size="small" onClick={() => setIsOpen(false)}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>

          <Divider sx={{ mb: 2 }} />

          {/* Dev Mode Toggle */}
          <Box 
            sx={{ 
              mb: 2, 
              p: 1.5, 
              backgroundColor: devMode ? 'success.light' : 'grey.100',
              borderRadius: 1,
              border: devMode ? '2px solid' : '1px solid',
              borderColor: devMode ? 'success.main' : 'grey.300',
            }}
          >
            <FormControlLabel
              control={
                <Switch
                  checked={devMode}
                  onChange={(e) => setDevMode(e.target.checked)}
                  color="success"
                />
              }
              label={
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                    Dev Mode {devMode ? '(ON)' : '(OFF)'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {devMode 
                      ? 'Orchestrator guards disabled - full control' 
                      : 'Normal mode - orchestrator enforces rules'}
                  </Typography>
                </Box>
              }
            />
          </Box>

          {/* Current State */}
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Current State
            </Typography>
            <Stack spacing={0.5} sx={{ fontSize: '0.875rem' }}>
              <Box>Step: <strong>{currentStep}</strong></Box>
              <Box>Modal: <strong>{isModalOpen ? 'Open' : 'Closed'}</strong></Box>
              <Box>Tour: <strong>{isTourActive ? `Active (${activeTour})` : 'Inactive'}</strong></Box>
              <Box>Dev Mode: <strong style={{ color: devMode ? '#2e7d32' : '#666' }}>{devMode ? 'ON' : 'OFF'}</strong></Box>
              {mockUserData && (
                <Box sx={{ fontSize: '0.75rem', color: 'warning.main', mt: 0.5 }}>
                  Mock: {mockUserData.creditBalance} credits, {mockUserData.hasProfile ? 'has' : 'no'} profile
                </Box>
              )}
            </Stack>
          </Box>

          <Divider sx={{ mb: 2 }} />

          {/* Step Control */}
          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Jump to Step</InputLabel>
            <Select
              value={currentStep}
              label="Jump to Step"
              onChange={(e) => handleStepChange(e.target.value as TutorialStep)}
              MenuProps={{
                sx: {
                  zIndex: 10000, // Higher than debug panel (9999)
                },
              }}
            >
              {steps.map((step) => (
                <MenuItem key={step} value={step}>
                  {step}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Quick Actions */}
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Quick Actions
          </Typography>
          <Stack spacing={1} sx={{ mb: 2 }}>
            <Button
              size="small"
              variant="outlined"
              onClick={forceOpenModal}
            >
              {isModalOpen ? '✓ Modal Open' : 'Open Modal'}
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={closeModal}
            >
              {!isModalOpen ? '✓ Modal Closed' : 'Close Modal'}
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => startTour('onboarding')}
            >
              {isTourActive ? '✓ Tour Active' : 'Start Tour'}
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={completeTour}
            >
              Complete Tour
            </Button>
          </Stack>

          <Divider sx={{ mb: 2 }} />

          {/* Reset Actions */}
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Reset Actions
          </Typography>
          <Stack spacing={1}>
            <Button
              size="small"
              variant="contained"
              color="primary"
              startIcon={<RefreshIcon />}
              onClick={() => {
                resetTutorial();
                setMockUserData(null);
              }}
            >
              Reset Tutorial
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="error"
              onClick={skipTutorial}
            >
              Skip Tutorial
            </Button>
          </Stack>

          <Divider sx={{ my: 2 }} />

          {/* Test Scenarios */}
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Test Scenarios {!devMode && <span style={{ color: '#d32f2f', fontSize: '0.75rem' }}>(Enable Dev Mode first!)</span>}
          </Typography>
          <Stack spacing={1} sx={{ opacity: devMode ? 1 : 0.5 }}>
            <Button
              size="small"
              variant="text"
              disabled={!devMode}
              onClick={() => {
                useTutorialStore.setState({
                  currentStep: 'welcome',
                  isModalOpen: true,
                  isTourActive: false,
                  activeTour: null,
                  mockUserData: { hasCredits: true, hasProfile: true, creditBalance: 100 },
                });
              }}
            >
              → New User (Welcome)
            </Button>
            <Button
              size="small"
              variant="text"
              disabled={!devMode}
              onClick={() => {
                useTutorialStore.setState({
                  currentStep: 'needs_credits',
                  isModalOpen: true,
                  isTourActive: false,
                  activeTour: null,
                  mockUserData: { hasCredits: false, hasProfile: false, creditBalance: 0 },
                });
              }}
            >
              → No Credits, No Profile
            </Button>
            <Button
              size="small"
              variant="text"
              disabled={!devMode}
              onClick={() => {
                useTutorialStore.setState({
                  currentStep: 'needs_import',
                  isModalOpen: true,
                  isTourActive: false,
                  activeTour: null,
                  mockUserData: { hasCredits: true, hasProfile: false, creditBalance: 100 },
                });
              }}
            >
              → Has Credits, No Profile
            </Button>
            <Button
              size="small"
              variant="text"
              disabled={!devMode}
              onClick={() => {
                useTutorialStore.setState({
                  currentStep: 'importing',
                  isModalOpen: false,
                  isTourActive: true,
                  activeTour: 'onboarding',
                  mockUserData: { hasCredits: true, hasProfile: false, creditBalance: 100 },
                });
              }}
            >
              → Importing (Tour Active)
            </Button>
            <Button
              size="small"
              variant="text"
              disabled={!devMode}
              onClick={() => {
                useTutorialStore.setState({
                  currentStep: 'ready_for_tour',
                  isModalOpen: true,
                  isTourActive: false,
                  activeTour: null,
                  mockUserData: { hasCredits: true, hasProfile: true, creditBalance: 100 },
                });
              }}
            >
              → Ready for Tour
            </Button>
          </Stack>
        </Paper>
      </Collapse>
    </>
  );
};

export default TutorialDebugPanel;
