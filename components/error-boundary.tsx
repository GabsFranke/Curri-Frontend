"use client";

import { Component, ErrorInfo, ReactNode } from "react";
import { useTranslations } from "next-intl";
import logger from "../lib/logger"; // Assuming logger.ts is in lib

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode; // Optional fallback component
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

function DefaultFallback() {
  const t = useTranslations("common");
  return (
    <div>
      <h2>{t("errorBoundary.title")}</h2>
      <p>{t("errorBoundary.body")}</p>
    </div>
  );
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log the error to our logger
    logger.error("ErrorBoundary caught an error:", {
      error: {
        message: error.message,
        stack: error.stack,
        name: error.name,
      },
      errorInfo: {
        componentStack: errorInfo.componentStack,
      },
    });
  }

  render() {
    if (this.state.hasError) {
      // You can render any custom fallback UI
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return <DefaultFallback />;
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
