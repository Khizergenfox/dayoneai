"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { buttonVariants } from "@/components/ui/button";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { cn } from "@/lib/utils";

export function LandingCta() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      setIsLoggedIn(!!user);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="h-9 w-36 animate-pulse rounded-lg bg-muted" />
        <div className="h-9 w-32 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  if (isLoggedIn) {
    return (
      <Link
        href="/dashboard"
        className={cn(buttonVariants({ size: "lg" }), "gap-2")}
      >
        <LayoutDashboard className="h-4 w-4" />
        Go to Dashboard
      </Link>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Link
        href="/signup"
        className={cn(buttonVariants({ size: "lg" }), "gap-2")}
      >
        Get Started
        <ArrowRight className="h-4 w-4" />
      </Link>
      <Link
        href="#how-it-works"
        className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
      >
        Learn More
      </Link>
    </div>
  );
}
