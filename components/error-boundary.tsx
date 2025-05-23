"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { logger } from "../lib/logger"; // Assuming logger.ts is in lib

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode; // Optional fallback component
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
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
      return (
        <div>
          <h2>Something went wrong.</h2>
          <p>We&apos;ve been notified and are looking into it.</p>
          {/* You could add a button to try reloading or go to homepage */}
          {/* <button onClick={() => window.location.reload()}>Try Again</button> */}
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
