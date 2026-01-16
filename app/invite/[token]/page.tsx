"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import Button from "@mui/material/Button";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { validateInviteToken, activateInvite, ApiError } from "@/lib/api";
import logger from "@/lib/logger";

type ValidationState = "loading" | "activating" | "success" | "invalid" | "used" | "error";

export default function InvitePage() {
  const params = useParams();
  const router = useRouter();
  const token = params.token as string;
  
  const [validationState, setValidationState] = useState<ValidationState>("loading");
  const [email, setEmail] = useState<string | undefined>();
  const [passwordSetupUrl, setPasswordSetupUrl] = useState<string | undefined>();
  const [errorMessage, setErrorMessage] = useState<string | undefined>();

  useEffect(() => {
    if (!token) {
      setValidationState("invalid");
      return;
    }

    const processInvite = async () => {
      try {
        // Step 1: Validate token
        logger.info("Validating invite token", { token });
        const validationResult = await validateInviteToken(token);
        
        if (!validationResult.valid) {
          setValidationState("invalid");
          logger.warn("Token validation failed", { token });
          return;
        }

        setEmail(validationResult.email);
        
        // Step 2: Activate invite (creates Auth0 user)
        setValidationState("activating");
        logger.info("Activating invite", { email: validationResult.email });
        
        const activationResult = await activateInvite(token);
        
        logger.info("Activation result received", { activationResult });
        
        // If we got a response with email, it's successful
        if (activationResult && activationResult.email) {
          setEmail(activationResult.email);
          setPasswordSetupUrl(activationResult.passwordSetupUrl);
          setValidationState("success");
          logger.info("Invite activated successfully", { email: activationResult.email });
        } else {
          setValidationState("error");
          setErrorMessage("Failed to activate invite");
          logger.warn("Activation returned invalid response", { activationResult });
        }
      } catch (error: unknown) {
        logger.error("Error processing invite", { token, error });
        
        if (error instanceof ApiError) {
          if (error.statusCode === 410 || error.statusCode === 409) {
            setValidationState("used");
          } else if (error.statusCode === 404) {
            setValidationState("invalid");
          } else {
            setValidationState("error");
            setErrorMessage(error.message || "An unexpected error occurred");
          }
        } else {
          setValidationState("error");
          setErrorMessage("An unexpected error occurred");
        }
      }
    };

    processInvite();
  }, [token]);

  const handleJoinWaitlist = () => {
    router.push("/");
  };

  const handleLogin = () => {
    window.location.href = "/api/auth/login";
  };

  return (
    <Container maxWidth="sm">
      <Box
        sx={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          py: 4,
        }}
      >
        {validationState === "loading" && (
          <Box sx={{ textAlign: "center" }}>
            <CircularProgress size={60} sx={{ mb: 3 }} />
            <Typography variant="h5" gutterBottom>
              Validating your invite...
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Please wait while we verify your invitation.
            </Typography>
          </Box>
        )}

        {validationState === "activating" && (
          <Box sx={{ textAlign: "center" }}>
            <CircularProgress size={60} sx={{ mb: 3 }} />
            <Typography variant="h5" gutterBottom>
              Creating your account...
            </Typography>
            {email && (
              <Typography variant="body1" color="text.secondary">
                Setting up account for {email}
              </Typography>
            )}
          </Box>
        )}

        {validationState === "success" && (
          <Box sx={{ textAlign: "center", maxWidth: 500 }}>
            <CheckCircleOutlineIcon 
              sx={{ fontSize: 80, color: "success.main", mb: 3 }} 
            />
            <Typography variant="h5" gutterBottom>
              Welcome to Curri!
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
              Your account has been created for <strong>{email}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
              Click the button below to set your password and get started, or check 
              your email for the password setup link.
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2, alignItems: "center" }}>
              {passwordSetupUrl && (
                <Button
                  variant="contained"
                  color="primary"
                  size="large"
                  fullWidth
                  sx={{ maxWidth: 300 }}
                  onClick={() => window.location.href = passwordSetupUrl}
                >
                  Set Password Now
                </Button>
              )}
              <Button
                variant="outlined"
                color="primary"
                size="large"
                fullWidth
                sx={{ maxWidth: 300 }}
                onClick={handleLogin}
              >
                Go to Login
              </Button>
            </Box>
          </Box>
        )}

        {validationState === "invalid" && (
          <Box sx={{ textAlign: "center", maxWidth: 500 }}>
            <ErrorOutlineIcon 
              sx={{ fontSize: 80, color: "error.main", mb: 3 }} 
            />
            <Typography variant="h5" gutterBottom>
              Invalid Invite
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
              The invite link you used is not valid. This could be because it has
              expired or was entered incorrectly.
            </Typography>
            <Button
              variant="contained"
              color="primary"
              size="large"
              onClick={handleJoinWaitlist}
            >
              Join Waitlist
            </Button>
          </Box>
        )}

        {validationState === "used" && (
          <Box sx={{ textAlign: "center", maxWidth: 500 }}>
            <InfoOutlinedIcon 
              sx={{ fontSize: 80, color: "info.main", mb: 3 }} 
            />
            <Typography variant="h5" gutterBottom>
              Invite Already Used
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
              This invitation has already been used to create an account. If you
              already have an account, please log in.
            </Typography>
            <Button
              variant="contained"
              color="primary"
              size="large"
              onClick={handleLogin}
            >
              Log In
            </Button>
          </Box>
        )}

        {validationState === "error" && (
          <Box sx={{ textAlign: "center", maxWidth: 500 }}>
            <ErrorOutlineIcon 
              sx={{ fontSize: 80, color: "error.main", mb: 3 }} 
            />
            <Typography variant="h5" gutterBottom>
              Activation Error
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
              {errorMessage || "We encountered an error while creating your account."}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
              Please try again or contact support if the problem persists.
            </Typography>
            <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
              <Button
                variant="outlined"
                color="primary"
                onClick={() => window.location.reload()}
              >
                Try Again
              </Button>
              <Button
                variant="contained"
                color="primary"
                onClick={handleJoinWaitlist}
              >
                Join Waitlist
              </Button>
            </Box>
          </Box>
        )}
      </Box>
    </Container>
  );
}
