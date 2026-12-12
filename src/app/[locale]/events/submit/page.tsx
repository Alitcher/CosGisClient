import type { Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import SubmitEventPage from "@/components/SubmitEventPage";

/** Search-engine title, description and language links (lib/seo.ts). */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageMetadata((await params).locale, "submitEvent", "/events/submit");
}

/**
 * "Suggest an event" page. `?kind=community` starts the form as a repeating local
 * meetup (the Community page button links here with it).
 */
export default async function SubmitEventRoute({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const kind = (await searchParams).kind === "community" ? "community" : "convention";
  const t = await getTranslations("SubmitEvent");

  return (
    <>
      <Nav />
      <div className="submit-shell">
        <h1 className="section-title">{t("title")}</h1>
        <SubmitEventPage kind={kind} />
      </div>
      <Footer />
    </>
  );
}
