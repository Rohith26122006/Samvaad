import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/ui/themes";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Classroom Assistant", template: "%s · Classroom Assistant" },
  description:
    "Live captions for every lecture. An accessible classroom platform with real-time speech-to-text, transcripts, attendance and achievements.",
};

export const viewport: Viewport = {
  themeColor: "#0f0f17",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${display.variable}`}>
      <body className="min-h-dvh">
        <ClerkProvider
          afterSignOutUrl="/"
          appearance={{
            theme: dark,
            variables: {
              colorPrimary: "#bef264",
              colorPrimaryForeground: "#1a2e05",
              borderRadius: "0.75rem",
            },
          }}
        >
          {children}
          <Toaster richColors position="top-right" />
        </ClerkProvider>
      </body>
    </html>
  );
}
