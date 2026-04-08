import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/components/common/theme-provider";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DayOneAI — Your Daily AI Coach",
  description:
    "Stay relevant in the AI era. Personalized daily learning powered by your own API key.",
  openGraph: {
    title: "DayOneAI — Your Daily AI Coach",
    description:
      "5 minutes a day. Personalized AI learning powered by your own API key. Open source.",
    type: "website",
    siteName: "DayOneAI",
  },
  twitter: {
    card: "summary_large_image",
    title: "DayOneAI — Your Daily AI Coach",
    description:
      "5 minutes a day. Personalized AI learning powered by your own API key.",
  },
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
          <Toaster theme="dark" position="bottom-right" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
