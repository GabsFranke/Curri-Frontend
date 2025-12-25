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
    setStep,
    openModal,
    closeModal,
    startTour,
    completeTour,
    skipTutorial,
    resetTutorial,
  } = useTutorialStore();

  // Only render in development
  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  const steps: TutorialStep[] = [
    'welcome',
    'needs_credits',
    'needs_import',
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

          {/* Current State */}
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Current State
            </Typography>
            <Stack spacing={0.5} sx={{ fontSize: '0.875rem' }}>
              <Box>Step: <strong>{currentStep}</strong></Box>
              <Box>Modal: <strong>{isModalOpen ? 'Open' : 'Closed'}</strong></Box>
              <Box>Tour: <strong>{isTourActive ? `Active (${activeTour})` : 'Inactive'}</strong></Box>
            </Stack>
          </Box>

          <Divider sx={{ mb: 2 }} />

          {/* Step Control */}
          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Jump to Step</InputLabel>
            <Select
              value={currentStep}
              label="Jump to Step"
              onChange={(e) => setStep(e.target.value as TutorialStep)}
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
              onClick={openModal}
              disabled={isModalOpen}
            >
              Open Modal
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={closeModal}
              disabled={!isModalOpen}
            >
              Close Modal
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => startTour('onboarding')}
              disabled={isTourActive}
            >
              Start Tour
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={completeTour}
              disabled={!isTourActive}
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
              onClick={resetTutorial}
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
            Test Scenarios
          </Typography>
          <Stack spacing={1}>
            <Button
              size="small"
              variant="text"
              onClick={() => {
                setStep('welcome');
                openModal();
              }}
            >
              → New User (Welcome)
            </Button>
            <Button
              size="small"
              variant="text"
              onClick={() => {
                setStep('needs_credits');
                openModal();
              }}
            >
              → No Credits
            </Button>
            <Button
              size="small"
              variant="text"
              onClick={() => {
                setStep('needs_import');
                openModal();
              }}
            >
              → Has Credits, No Profile
            </Button>
            <Button
              size="small"
              variant="text"
              onClick={() => {
                setStep('importing');
                startTour('onboarding');
              }}
            >
              → Importing (Tour Active)
            </Button>
          </Stack>
        </Paper>
      </Collapse>
    </>
  );
};

export default TutorialDebugPanel;
