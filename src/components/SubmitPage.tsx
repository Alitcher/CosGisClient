"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { RepeatForm } from "@/lib/recurrence";
import type { SpotPurpose } from "./SubmitSpotForm";

/**
 * The Submit page (/submit): Event and Spot tabs on top, the form under them.
 * Both forms stay mounted (the other one is only hidden), so switching tabs keeps
 * what was typed. The tab is written to the URL (?type=spot) so a reload stays on it.
 *
 * The forms load in the browser only (ssr: false): they read the saved draft from
 * localStorage while rendering, which the server can't do.
 */
const SubmitEventForm = dynamic(() => import("./SubmitEventForm"), { ssr: false });
const SubmitSpotForm = dynamic(() => import("./SubmitSpotForm"), { ssr: false });

export type SubmitTab = "event" | "spot";

export default function SubmitPage({ tab: startTab, kind, purpose }: { tab: SubmitTab; kind: RepeatForm["kind"]; purpose: SpotPurpose }) {
  const t = useTranslations("Submit");
  const [tab, setTab] = useState<SubmitTab>(startTab);

  function choose(next: SubmitTab) {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("type", next);
    window.history.replaceState(null, "", url);
  }

  return (
    <>
      <h1 className="section-title">{t("title")}</h1>
      <div className="submit-tabs" role="tablist">
        {(["event", "spot"] as const).map((x) => (
          <button key={x} type="button" role="tab" aria-selected={tab === x} className={tab === x ? "on" : ""} onClick={() => choose(x)}>
            {x === "event" ? t("tabEvent") : t("tabSpot")}
          </button>
        ))}
      </div>
      <div hidden={tab !== "event"}><SubmitEventForm kind={kind} /></div>
      <div hidden={tab !== "spot"}><SubmitSpotForm purpose={purpose} /></div>
    </>
  );
}
