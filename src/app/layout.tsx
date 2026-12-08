import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const DESCRIPTION =
  "Explore the facets of FAIR Digital Objects: resolve PIDs, inspect records and navigate the FDO graph.";

export const metadata: Metadata = {
  metadataBase: new URL("https://kit-data-manager.github.io/fairdoscope/"),
  applicationName: "FAIR-DOscope",
  title: { default: "FAIR-DOscope", template: "%s · FAIR-DOscope" },
  description: DESCRIPTION,
  openGraph: {
    title: "FAIR-DOscope",
    description: DESCRIPTION,
    siteName: "FAIR-DOscope",
    type: "website",
  },
  twitter: { card: "summary", title: "FAIR-DOscope", description: DESCRIPTION },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1117" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
