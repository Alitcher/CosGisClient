import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Analytics } from "@vercel/analytics/next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import ThemeSync from "@/components/ThemeSync";
import ThemeScript from "@/components/ThemeScript";
import { SITE_URL } from "@/lib/serverData";
import "../globals.css";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

// Pre-render every page once per language at build time.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Metadata" });
  return {
    // Absolute base for share-preview links and images (Facebook needs full URLs).
    metadataBase: new URL(SITE_URL),
    title: { default: t("title"), template: "%s | CosOverHere" },
    description: t("description"),
    openGraph: { siteName: t("title"), title: t("title"), description: t("description"), type: "website" },
  };
}

// Runs before paint to set the theme and avoid a flash of the wrong mode.
const themeInit = `(function(){try{var k='cosplaymap-theme';var s=localStorage.getItem(k);var m=window.matchMedia('(prefers-color-scheme: light)').matches;document.documentElement.setAttribute('data-theme',s||(m?'light':'dark'));}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`;

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Sets the theme before paint (no wrong-theme flash). See ThemeScript for why not next/script. */}
        <ThemeScript code={themeInit} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Inter:wght@400;500;600;700;800;900&family=Noto+Sans+Thai:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning>
        {/* Hands this language's messages to the client components ("use client"). */}
        <NextIntlClientProvider>
          <ThemeSync />
          {/* .page: full screen height, so the footer sits at the bottom on short pages */}
          <div className="page">{children}</div>
          {/* Vercel Web Analytics: visitor counts, countries and pages (no cookies). See vercel.com, Analytics tab. */}
          <Analytics />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
