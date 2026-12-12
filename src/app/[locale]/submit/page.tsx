import type { Locale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import SubmitPage from "@/components/SubmitPage";

/** Search-engine title, description and language links (lib/seo.ts). */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageMetadata((await params).locale, "submit", "/submit");
}

/**
 * Submit page: suggest an event or a spot, with tabs on top to switch.
 *   ?type=spot             open on the Spot tab (default: event)
 *   ?kind=community        event form starts as a repeating local meetup
 *   ?purpose=practice      spot form starts as a practice place
 */
export default async function SubmitRoute({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ type?: string; kind?: string; purpose?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const q = await searchParams;

  return (
    <>
      <Nav />
      <div className="submit-shell">
        <SubmitPage
          tab={q.type === "spot" ? "spot" : "event"}
          kind={q.kind === "community" ? "community" : "convention"}
          purpose={q.purpose === "practice" ? "practice" : "photo"}
        />
      </div>
      <Footer />
    </>
  );
}
