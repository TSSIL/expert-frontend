import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { EMPTY_DATABASE, EMPTY_TAXONOMY } from "@/lib/types";
import { loadCommunity, errorMessage } from "@/lib/repository";
import { createClient } from "@/lib/supabase/server";
export const metadata: Metadata = {
  title: "EXPRT — Experts United",
  description:
    "A practical Q&A community for Textile, Leather and Automotive professionals.",
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let initialDb = EMPTY_DATABASE;
  let initialTaxonomy = EMPTY_TAXONOMY;
  let initialError = "";
  const supabase = await createClient();
  if (supabase) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const initial = await loadCommunity(supabase, user);
      initialDb = initial.db;
      initialTaxonomy = initial.taxonomy;
    } catch (error) {
      initialError = errorMessage(error);
    }
  }
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <AppShell
          initialDb={initialDb}
          initialTaxonomy={initialTaxonomy}
          initialError={initialError}
        >
          <Suspense fallback={<div className="card">Loading EXPRT…</div>}>
            {children}
          </Suspense>
        </AppShell>
      </body>
    </html>
  );
}
