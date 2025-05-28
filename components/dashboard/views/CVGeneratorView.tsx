"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Stepper from "@mui/material/Stepper";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";

const steps = [
  "Select Template & Input Job Description",
  "AI Generates Content Sections",
  "Review & Refine",
  "Download PDF",
];

const CVGeneratorView = () => {
  const [activeStep, setActiveStep] = React.useState(0);

  const handleNext = () => {
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
  };

  const getStepContent = (step: number) => {
    switch (step) {
      case 0:
        return (
          <Box>
            <Typography sx={{ mt: 2, mb: 1 }}>
              Step 1: Template & Job Description
            </Typography>
            <TextField
              label="Paste Job Description Here"
              multiline
              rows={6}
              fullWidth
              variant="outlined"
              sx={{ mb: 2 }}
              placeholder="e.g., We are looking for a proactive Software Engineer..."
            />
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Select a Template (Placeholder)
            </Typography>
            {/* Placeholder for template selector component */}
            <Paper
              variant="outlined"
              sx={{
                p: 2,
                minHeight: 100,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                bgcolor: "grey.100",
              }}
            >
              Template Selector Component will go here.
            </Paper>
          </Box>
        );
      case 1:
        return (
          <Box>
            <Typography sx={{ mt: 2, mb: 1 }}>
              Step 2: AI Content Generation
            </Typography>
            <Typography>
              AI is now crafting your CV sections based on your profile and the
              job description. This might take a moment...
            </Typography>
            {/* Placeholder for AI generation progress or preview */}
            <Paper
              variant="outlined"
              sx={{
                p: 2,
                mt: 2,
                minHeight: 150,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                bgcolor: "grey.100",
              }}
            >
              CV Preview / Content Sections will appear here.
            </Paper>
          </Box>
        );
      case 2:
        return (
          <Box>
            <Typography sx={{ mt: 2, mb: 1 }}>
              Step 3: Review & Refine
            </Typography>
            <Typography>
              Review the generated content. You can make edits directly or ask
              the AI assistant for revisions.
            </Typography>
            {/* Placeholder for editable CV preview and chat interface integration */}
            <Paper
              variant="outlined"
              sx={{
                p: 2,
                mt: 2,
                minHeight: 200,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                bgcolor: "grey.100",
              }}
            >
              Editable CV Preview and Chat for refinement.
            </Paper>
          </Box>
        );
      case 3:
        return (
          <Box>
            <Typography sx={{ mt: 2, mb: 1 }}>Step 4: Download PDF</Typography>
            <Typography>
              Your CV is ready! Download it as a high-quality PDF.
            </Typography>
            <Button variant="contained" sx={{ mt: 2 }}>
              Download PDF (Placeholder)
            </Button>
          </Box>
        );
      default:
        return "Unknown step";
    }
  };

  return (
    <Paper elevation={0} sx={{ p: 3 }}>
      <Typography variant="h5" component="h2" gutterBottom>
        CV Generator
      </Typography>
      <Stepper activeStep={activeStep} sx={{ mb: 3 }}>
        {steps.map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>
      <React.Fragment>
        {activeStep === steps.length ? (
          <React.Fragment>
            <Typography sx={{ mt: 2, mb: 1 }}>
              All steps completed - CV Generation Process Finished (Placeholder)
            </Typography>
            <Button onClick={() => setActiveStep(0)} sx={{ mt: 2 }}>
              Start New CV
            </Button>
          </React.Fragment>
        ) : (
          <React.Fragment>
            {getStepContent(activeStep)}
            <Box
              sx={{
                display: "flex",
                flexDirection: "row",
                pt: 2,
                mt: 2,
                borderTop: "1px solid",
                borderColor: "divider",
              }}
            >
              <Button
                color="inherit"
                disabled={activeStep === 0}
                onClick={handleBack}
                sx={{ mr: 1 }}
              >
                Back
              </Button>
              <Box sx={{ flex: "1 1 auto" }} />
              <Button onClick={handleNext} variant="contained">
                {activeStep === steps.length - 1 ? "Finish & Download" : "Next"}
              </Button>
            </Box>
          </React.Fragment>
        )}
      </React.Fragment>
    </Paper>
  );
};

export default CVGeneratorView;
