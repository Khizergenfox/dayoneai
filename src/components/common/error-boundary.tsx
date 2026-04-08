"use client";

import { Component, type ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: ReactNode;
  fallbackMessage?: string;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = "Something went wrong.";
    const msg = error.message.toLowerCase();

    if (msg.includes("api key") || msg.includes("invalid key") || msg.includes("401")) {
      message = "There's an issue with your API key. Check Settings to make sure it's valid.";
    } else if (msg.includes("rate limit") || msg.includes("429")) {
      message = "You've hit a rate limit. Wait a minute and try again.";
    } else if (msg.includes("network") || msg.includes("fetch")) {
      message = "Network error. Check your internet connection and try again.";
    }

    return { hasError: true, errorMessage: message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <Card className="border-destructive/30">
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <p className="text-sm font-medium">
              {this.props.fallbackMessage || this.state.errorMessage}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => this.setState({ hasError: false, errorMessage: "" })}
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      );
    }

    return this.props.children;
  }
}
