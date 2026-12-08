import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { RoleProvider } from "@/components/role-context";
import { ToastProvider } from "@/components/ui/toast";
import { TopNav } from "@/components/top-nav";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VeriVote — Verifiable Online Voting",
  description: "A cryptographically verifiable online voting system.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-obsidian text-ink">
        <a
          href="#main"
          className="sr-only z-[70] rounded bg-ink px-3 py-2 text-sm text-obsidian focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <RoleProvider>
          <ToastProvider>
            <TopNav />
            <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
              {children}
            </main>
            <footer className="border-t border-line py-6">
              <p className="mx-auto max-w-6xl px-4 font-mono text-xs text-faint sm:px-6">
                VERIVOTE · PORTFOLIO DEMO · USE THE ROLE SWITCHER TO EXPLORE
              </p>
            </footer>
          </ToastProvider>
        </RoleProvider>
      </body>
    </html>
  );
}
