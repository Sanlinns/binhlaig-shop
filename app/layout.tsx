
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ThemeProvider } from "next-themes";
import "./globals.css";

export const metadata: Metadata = {
  title: "Binhlaig Shop",
  description: "Binhlaig Shop ဆိုင်စီမံခန့်ခွဲမှု",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="my" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}