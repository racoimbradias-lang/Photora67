import type { Metadata } from "next";
import { Instrument_Sans, Newsreader } from "next/font/google";
import { getCurrentUser } from "@/lib/auth";
import "./globals.css";

const display = Newsreader({ subsets: ["latin"], variable: "--f-display" });
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--f-sans" });

export const metadata: Metadata = {
  title: "Photora",
  description: "Registre, organize e compartilhe suas fotografias.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const theme = user?.theme ?? "system";
  const htmlClass = `${display.variable} ${sans.variable}${theme === "dark" ? " dark" : ""}`;

  return (
    <html lang="pt-BR" className={htmlClass} suppressHydrationWarning>
      <head>
        {theme === "system" && (
          <script
            dangerouslySetInnerHTML={{
              __html: "document.documentElement.classList.toggle('dark',matchMedia('(prefers-color-scheme: dark)').matches)",
            }}
          />
        )}
      </head>
      <body className="min-h-dvh bg-paper font-sans text-ink antialiased dark:bg-ink dark:text-paper">
        {children}
      </body>
    </html>
  );
}
