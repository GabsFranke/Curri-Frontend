"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import Button from "@mui/material/Button";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { validateInviteToken, activateInvite, ApiError } from "@/lib/api";
import { PublicSection, START_FREE_HREF } from "@/components/public";
import logger from "@/lib/logger";

type ValidationState = "loading" | "activating" | "success" | "invalid" | "used" | "error";

type StatusTone = "success" | "error" | "info";

/** One state of the page: a tinted icon tile (a spinner while it waits), a title, its text and its actions, centred. */
function InviteStatus({
  icon,
  tone,
  title,
  children,
  actions,
}: {
  /** The tile's icon; without one the tile shows a spinner. */
  icon?: React.ReactNode;
  tone?: StatusTone;
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        gap: 1.5,
        mx: "auto",
        maxWidth: "30rem",
      }}
    >
      <Box
        aria-hidden={icon ? true : undefined}
        sx={(theme) => ({
          width: 56,
          height: 56,
          display: "grid",
          placeItems: "center",
          mb: 1,
          borderRadius: `${theme.tokens.radius.lg}px`,
          bgcolor: tone ? theme.palette[tone].soft : theme.palette.primary.soft,
          color: tone ? theme.palette[tone].text : theme.palette.primary.text,
        })}
      >
        {icon ?? <CircularProgress size={24} color="inherit" aria-label="Loading" />}
      </Box>
      <Typography variant="h3" component="h1">
        {title}
      </Typography>
      {children}
      {actions && (
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1.5, mt: 2 }}>{actions}</Box>
      )}
    </Box>
  );
}

export default function InvitePage() {
  const params = useParams();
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

  const handleLogin = () => {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the Auth0 /auth routes are handled by the proxy, not App Router pages, so they need a full page load
    window.location.href = "/auth/login";
  };

  return (
    <PublicSection>
      {validationState === "loading" && (
        <InviteStatus title="Validating your invite...">
          <Typography variant="body1" sx={{ color: "text.secondary" }}>
            Please wait while we verify your invitation.
          </Typography>
        </InviteStatus>
      )}

      {validationState === "activating" && (
        <InviteStatus title="Creating your account...">
          {email && (
            <Typography variant="body1" sx={{ color: "text.secondary" }}>
              Setting up account for {email}
            </Typography>
          )}
        </InviteStatus>
      )}

      {validationState === "success" && (
        <InviteStatus
          tone="success"
          icon={<CheckCircleOutlineIcon />}
          title="Welcome to Curri!"
          actions={
            <>
              {passwordSetupUrl && (
                <Button
                  variant="contained"
                  size="large"
                  onClick={() => window.location.href = passwordSetupUrl}
                >
                  Set Password Now
                </Button>
              )}
              <Button variant="outlined" size="large" onClick={handleLogin}>
                Go to Login
              </Button>
            </>
          }
        >
          <Typography variant="body1" sx={{ color: "text.secondary" }}>
            Your account has been created for <strong>{email}</strong>
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Click the button below to set your password and get started, or check
            your email for the password setup link.
          </Typography>
        </InviteStatus>
      )}

      {validationState === "invalid" && (
        <InviteStatus
          tone="error"
          icon={<ErrorOutlineIcon />}
          title="Invalid Invite"
          actions={
            <Button variant="contained" size="large" href={START_FREE_HREF}>
              Sign up
            </Button>
          }
        >
          <Typography variant="body1" sx={{ color: "text.secondary" }}>
            The invite link you used is not valid. This could be because it has
            expired or was entered incorrectly.
          </Typography>
        </InviteStatus>
      )}

      {validationState === "used" && (
        <InviteStatus
          tone="info"
          icon={<InfoOutlinedIcon />}
          title="Invite Already Used"
          actions={
            <Button variant="contained" size="large" onClick={handleLogin}>
              Log In
            </Button>
          }
        >
          <Typography variant="body1" sx={{ color: "text.secondary" }}>
            This invitation has already been used to create an account. If you
            already have an account, please log in.
          </Typography>
        </InviteStatus>
      )}

      {validationState === "error" && (
        <InviteStatus
          tone="error"
          icon={<ErrorOutlineIcon />}
          title="Activation Error"
          actions={
            <>
              <Button variant="outlined" onClick={() => window.location.reload()}>
                Try Again
              </Button>
              <Button variant="contained" href={START_FREE_HREF}>
                Sign up
              </Button>
            </>
          }
        >
          <Typography variant="body1" sx={{ color: "text.secondary" }}>
            {errorMessage || "We encountered an error while creating your account."}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Please try again or contact support if the problem persists.
          </Typography>
        </InviteStatus>
      )}
    </PublicSection>
  );
}
