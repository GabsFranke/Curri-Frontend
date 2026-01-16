"use client";

import React, { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import { useTheme } from "@mui/material/styles";
import { responsive } from "@/styles/themeUtils";
import { submitToWaitlist, ApiError } from "@/lib/api";
import logger from "@/lib/logger";

type SubmissionState = "idle" | "submitting" | "success" | "error";

const WaitlistSection = () => {
  const theme = useTheme();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [state, setState] = useState<SubmissionState>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email) {
      setErrorMessage("Please enter your email");
      return;
    }

    setState("submitting");
    setErrorMessage("");

    try {
      await submitToWaitlist({ email, name: name || undefined });
      setState("success");
      logger.info("Waitlist submission successful", { email });
    } catch (error: unknown) {
      setState("error");
      
      if (error instanceof ApiError) {
        setErrorMessage(error.message || "Failed to join waitlist. Please try again.");
      } else {
        setErrorMessage("Failed to join waitlist. Please try again.");
      }
      
      logger.error("Waitlist submission failed", { email, error });
    }
  };

  if (state === "success") {
    return (
      <Box
        sx={{
          py: responsive.paddingLarge,
          bgcolor: "background.paper",
          borderTop: `1px solid ${theme.palette.divider}`,
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Container maxWidth="sm">
          <Box sx={{ textAlign: "center" }}>
            <CheckCircleOutlineIcon 
              sx={{ fontSize: 80, color: "success.main", mb: 2 }} 
            />
            <Typography variant="h4" gutterBottom sx={{ fontWeight: "bold" }}>
              {`You're`} on the list!
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
              Thanks for joining our waitlist. {`We've`} sent a confirmation email to{" "}
              <strong>{email}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {`We'll`} notify you as soon as {`we're`} ready to welcome you to Curri.
            </Typography>
          </Box>
        </Container>
      </Box>
    );
  }

  return (
    <Box
      id="waitlist-section"
      sx={{
        py: responsive.paddingLarge,
        bgcolor: "primary.main",
        color: "primary.contrastText",
      }}
    >
      <Container maxWidth="sm">
        <Box sx={{ textAlign: "center", mb: 4 }}>
          <Typography
            component="h2"
            variant="h3"
            gutterBottom
            sx={{ fontWeight: "bold", mb: 2 }}
          >
            Join the Waitlist
          </Typography>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Curri is currently invite-only. Be among the first to experience 
            AI-powered CV creation.
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.9 }}>
            {`We'll`} send you an invite as soon as {`we're`} ready!
          </Typography>
        </Box>

        <Box
          component="form"
          onSubmit={handleSubmit}
          sx={{
            bgcolor: "background.paper",
            p: 4,
            borderRadius: 2,
            boxShadow: theme.shadows[8],
          }}
        >
          <TextField
            fullWidth
            label="Name (optional)"
            variant="outlined"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={state === "submitting"}
            sx={{ mb: 2 }}
          />
          <TextField
            fullWidth
            required
            label="Email Address"
            type="email"
            variant="outlined"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={state === "submitting"}
            error={state === "error"}
            helperText={state === "error" ? errorMessage : ""}
            sx={{ mb: 3 }}
          />
          <Button
            type="submit"
            fullWidth
            variant="contained"
            size="large"
            disabled={state === "submitting"}
            sx={{
              py: 1.5,
              fontSize: "1.1rem",
            }}
          >
            {state === "submitting" ? (
              <>
                <CircularProgress size={24} sx={{ mr: 1 }} />
                Joining...
              </>
            ) : (
              "Join Waitlist"
            )}
          </Button>
        </Box>

        <Typography
          variant="caption"
          sx={{
            display: "block",
            textAlign: "center",
            mt: 3,
            opacity: 0.8,
          }}
        >
          {`We'll`} never share your email. Unsubscribe anytime.
        </Typography>
      </Container>
    </Box>
  );
};

export default WaitlistSection;
