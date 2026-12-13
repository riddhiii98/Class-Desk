import type { Metadata } from "next";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ClubDesk.com — One Platform. Every Club. Everything Organized.",
    template: "%s | ClubDesk.com",
  },
  description:
    "ClubDesk.com is the shared workspace for college club team leaders, admins, and members to coordinate events, tasks, deadlines, and blockers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-foreground">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
