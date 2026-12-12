"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { usePlaceStore } from "@/lib/placesStore";
import { placeMatches } from "@/lib/search";
import { Link } from "@/i18n/navigation";
import SpotCard from "@/components/SpotCard";
import SearchBox from "@/components/SearchBox";
import SectionFilters from "@/components/SectionFilters";
import { EMPTY_SECTION_FILTER, matchesSection } from "@/lib/sectionFilter";
import { isPracticeType } from "@/types";

export default function SpotsPage() {
  const t = useTranslations("Spots");
  const tc = useTranslations("Common");
  const th = useTranslations("Home"); // same description as the home page section
  const [q, setQ] = useState("");
  // Photo-shoot spots only; dance studios and practice spaces live on /practice.
  const all = usePlaceStore().places.filter((p) => !isPracticeType(p.type));
  // Same Filters button and row (country / city / age / price) as the home page spots section.
  const [filter, setFilter] = useState(EMPTY_SECTION_FILTER);
  // A spot is free unless marked paid (same as the price tag on its card).
  const filterable = (p: (typeof all)[number]) => ({ ...p, free: p.price !== "paid" });
  const places = all.filter((p) => matchesSection(filterable(p), filter) && placeMatches(p, q));

  return (
    <>
      <Nav />
      <div className="spots-shell">
        <h1 className="section-title">{t("title")}</h1>
        <p className="section-desc muted">{th("hotSpotsDesc")}</p>
        <div className="page-actions">
          <Link className="btn" href="/submit?type=spot">{tc("submitSpot")}</Link>
        </div>
        <hr className="divider" />
        {all.length > 0 && <SectionFilters value={filter} onChange={setFilter} items={all.map(filterable)} />}
        <div className="search-row">
          <SearchBox value={q} onChange={setQ} placeholder={t("search")} />
        </div>

        <div className="grid spots-grid">
          {places.map((p) => <SpotCard key={p.id} place={p} />)}
          {places.length === 0 && (
            <div className="card" style={{ padding: 30, textAlign: "center", color: "var(--text-2)" }}>
              {all.length === 0 ? t("empty") : t("noMatches")}
            </div>
          )}
        </div>
      </div>
      <Footer />
    </>
  );
}
