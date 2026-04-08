import { Sparkles } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex items-center gap-2 text-2xl font-bold">
            <Sparkles className="h-6 w-6 text-indigo-400" />
            DayOneAI
          </div>
          <p className="text-sm text-muted-foreground">
            Your daily AI learning coach
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
