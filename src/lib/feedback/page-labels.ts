/**
 * Map a Next.js pathname to a human-readable screen label for feedback tagging.
 * Order matters: more-specific routes must come BEFORE generic prefix matches.
 */
export function getPageLabel(pathname: string): string {
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname.startsWith("/dashboard/")) return "Dashboard";
  if (pathname === "/mentor" || pathname.startsWith("/mentor/")) return "AI Mentor";
  if (pathname === "/profile") return "My Profile";
  if (pathname === "/settings") return "Settings";
  if (pathname === "/onboarding") return "Onboarding";
  if (pathname === "/admin/knowledge-base") return "Admin: Knowledge Base";
  if (pathname === "/admin/feedbacks") return "Admin: Feedbacks";
  if (pathname.startsWith("/admin/users")) return "Admin: User Detail";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "Admin Dashboard";
  return pathname;
}
