"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { apiSubmitPlace, ApiError } from "@/lib/api";
import { geocode } from "@/lib/geocode";
import { useCityFromCoords } from "@/lib/useCityFromCoords";
import AddressAutocomplete from "./AddressAutocomplete";
import CitySelect from "./CitySelect";
import AgeFields from "./AgeFields";
import { EMPTY_AGE, ageError, ageFields, type AgeForm } from "@/lib/age";
import { PHOTO_TYPES, PRACTICE_TYPES, FACILITIES, type City, type Country, type Lang, type PlaceType, type Booking, type Price, type Facility } from "@/types";

/**
 * The "Suggest a spot" form, the Spot tab of the Submit page (/submit). Submissions land
 * in the pending queue (status: pending) and only appear on the map after an admin
 * approves them in the admin dashboard's Pending tab.
 *
 * Photo spot / Practice place switch at the top: practice places get practice place
 * types plus booking / price / facilities fields. (Whether under-18s may use a place is
 * set by an admin, never by submitters.)
 *
 * Save draft: keeps the form in this browser (localStorage), one draft per purpose.
 * It comes back when the page is opened again and is removed after a successful submit
 * or "Start over". Reads localStorage while rendering, so the page loads it with
 * ssr: false (SubmitPage.tsx).
 */
export type SpotPurpose = "photo" | "practice";
type Form = {
  name: string; type: PlaceType; country: Country; city: City; address: string;
  lng: string; lat: string; themes: string; photo: string;
  description: string; openingHours: string; submittedBy: string;
  booking: Booking | ""; price: Price | ""; priceNote: string; facilities: Facility[]; bookingUrl: string;
  age: AgeForm; // suggested ages, "from" required
};
const EMPTY: Form = { name: "", type: "cafe", country: "FI", city: "", address: "", lng: "", lat: "", themes: "", photo: "", description: "", openingHours: "", submittedBy: "", booking: "", price: "", priceNote: "", facilities: [], bookingUrl: "", age: EMPTY_AGE };

const typesFor = (p: SpotPurpose) => (p === "practice" ? PRACTICE_TYPES : PHOTO_TYPES);
const emptyFor = (p: SpotPurpose): Form => ({ ...EMPTY, type: typesFor(p)[0]! });
const draftKey = (p: SpotPurpose) => `submitSpotDraft:${p}`;

function readDraft(p: SpotPurpose): Form | null {
  try {
    const raw = localStorage.getItem(draftKey(p));
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<Form>;
    // Merge over EMPTY so a draft saved before a new field was added still works.
    return { ...emptyFor(p), ...d };
  } catch {
    return null; // storage blocked or a broken draft: start empty
  }
}

export default function SubmitSpotForm({ purpose: startPurpose = "photo" }: { purpose?: SpotPurpose }) {
  const t = useTranslations("SubmitSpot");
  const locale = useLocale() as Lang; // the text is written in the UI language (used for auto-translation)
  const tp = useTranslations("SubmitPractice");
  const tPr = useTranslations("Practice");
  const tf = useTranslations("SubmitForm");
  const ta = useTranslations("Age");
  const ts = useTranslations("Submit");
  const tType = useTranslations("PlaceTypes");
  const router = useRouter();
  const [purpose, setPurpose] = useState<SpotPurpose>(startPurpose);
  const practice = purpose === "practice";
  const types = typesFor(purpose);
  const [f, setF] = useState<Form>(() => readDraft(startPurpose) ?? emptyFor(startPurpose));
  const [note, setNote] = useState<string | null>(() => (readDraft(startPurpose) ? tf("draftLoaded") : null));
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => ({ ...s, [k]: v }));
  const toggleFacility = (x: Facility) =>
    set("facilities", f.facilities.includes(x) ? f.facilities.filter((y) => y !== x) : [...f.facilities, x]);
  const cityDetect = useCityFromCoords(f.lng, f.lat, (p) => setF((s) => ({ ...s, country: p.country, city: p.city ?? "" })));
  const listPath = practice ? "/practice" : "/spots";

  /** Photo spot <-> practice place: each has its own draft, so load the other one (or empty). */
  function switchPurpose(p: SpotPurpose) {
    if (p === purpose) return;
    const d = readDraft(p);
    setPurpose(p);
    setF(d ?? emptyFor(p));
    setNote(d ? tf("draftLoaded") : null);
  }

  function saveDraft() {
    try {
      localStorage.setItem(draftKey(purpose), JSON.stringify(f));
      setNote(tf("draftSaved"));
    } catch {
      setNote(tf("draftFailed"));
    }
  }

  function startOver() {
    try { localStorage.removeItem(draftKey(purpose)); } catch { /* nothing to remove */ }
    setF(emptyFor(purpose));
    setNote(null);
  }

  async function submit() {
    if (!f.name.trim()) return alert(t("required"));
    let lng = Number(f.lng), lat = Number(f.lat), city = f.city.trim();
    if (f.lng === "" || f.lat === "") {
      const hit = (await geocode(f.address, undefined, f.country).catch(() => []))[0];
      if (!hit) return alert(t("needCoords"));
      lng = hit.lng; lat = hit.lat;
      if (!city && hit.city) city = hit.city;
    }
    if (!city) return alert(tf("needCity"));
    const ae = ageError(f.age);
    if (ae) return alert(ta(ae));
    setBusy(true);
    try {
      await apiSubmitPlace({
        name: f.name.trim(), lang: locale, type: f.type, country: f.country, city,
        address: f.address.trim() || undefined,
        lng, lat,
        themes: f.themes.split(",").map((x) => x.trim()).filter(Boolean),
        photos: f.photo.trim() ? [{ url: f.photo.trim() }] : [],
        description: f.description.trim() || undefined,
        openingHours: f.openingHours.trim() || undefined,
        ...ageFields(f.age),
        submittedBy: f.submittedBy.trim() || undefined,
        ...(practice && {
          booking: f.booking || undefined,
          price: f.price || undefined,
          priceNote: f.priceNote.trim() || undefined,
          facilities: f.facilities,
          bookingUrl: f.bookingUrl.trim() || undefined,
        }),
      });
      try { localStorage.removeItem(draftKey(purpose)); } catch { /* draft is gone either way */ }
      setSent(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) alert(tf("duplicate"));
      else alert(tf("submitFailed", { error: (err as Error).message }));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="card submit-card">
        <h2 className="submit-thanks">{tf("thanksTitle")}</h2>
        <p className="muted">{practice ? tp("thanksText") : t("thanksText")}</p>
        <div className="submit-foot">
          <Link className="btn" href={listPath}>{tf("done")}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="card submit-card">
      <div className="seg">
        {(["photo", "practice"] as const).map((p) => (
          <button key={p} type="button" className={purpose === p ? "on" : ""} onClick={() => switchPurpose(p)}>
            {p === "practice" ? ts("spotPractice") : ts("spotPhoto")}
          </button>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 14 }}>{practice ? tp("intro") : t("intro")}</p>
      {note && (
        <p className="submit-note">
          {note}{" "}
          <button className="link-btn" type="button" onClick={startOver}>{tf("startOver")}</button>
        </p>
      )}
      <div className="field"><label>{t("name")}</label><input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={practice ? tp("namePlaceholder") : t("namePlaceholder")} /></div>
      <div className="field"><label>{t("type")}</label><select value={f.type} onChange={(e) => set("type", e.target.value as PlaceType)}>{types.map((x) => <option key={x} value={x}>{x === "outdoor" ? t("typeOutdoor") : tType(x)}</option>)}</select></div>
      <div className="field">
        <label>{t("address")}</label>
        <AddressAutocomplete
          country={f.country}
          value={f.address}
          onChange={(v) => setF((s) => ({ ...s, address: v, lng: "", lat: "" }))}
          onSelect={(r) => {
            set("address", r.label);
            set("lng", String(r.lng));
            set("lat", String(r.lat));
          }}
          placeholder={t("addressPlaceholder")}
        />
      </div>
      <CitySelect country={f.country} city={f.city} onCountry={(c) => set("country", c)} onCity={(c) => set("city", c)} detect={cityDetect} />
      <div className="field"><label>{practice ? tp("genres") : t("themes")}</label><input value={f.themes} onChange={(e) => set("themes", e.target.value)} placeholder={practice ? tp("genresPlaceholder") : t("themesPlaceholder")} /></div>
      <AgeFields value={f.age} onChange={(p) => set("age", { ...f.age, ...p })} />
      {practice && (
        <>
          <div className="field-row">
            <div className="field"><label>{tp("booking")}</label><select value={f.booking} onChange={(e) => set("booking", e.target.value as Form["booking"])}><option value="">{tp("notSet")}</option>{(["drop-in", "booking-required", "classes-only"] as const).map((x) => <option key={x} value={x}>{tPr(x)}</option>)}</select></div>
            <div className="field"><label>{tp("price")}</label><select value={f.price} onChange={(e) => set("price", e.target.value as Form["price"])}><option value="">{tp("notSet")}</option><option value="free">{tPr("free")}</option><option value="paid">{tPr("paid")}</option></select></div>
          </div>
          <div className="field"><label>{tp("priceNote")}</label><input value={f.priceNote} onChange={(e) => set("priceNote", e.target.value)} placeholder={tp("priceNotePlaceholder")} /></div>
          <div className="field">
            <label>{tp("facilities")}</label>
            <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
              {FACILITIES.map((x) => (
                <label key={x} style={{ display: "inline-flex", gap: 6, alignItems: "center", fontWeight: 400 }}>
                  <input type="checkbox" checked={f.facilities.includes(x)} onChange={() => toggleFacility(x)} /> {tPr(x)}
                </label>
              ))}
            </div>
          </div>
          <div className="field"><label>{tp("bookingUrl")}</label><input value={f.bookingUrl} onChange={(e) => set("bookingUrl", e.target.value)} placeholder="https://..." /></div>
        </>
      )}
      <div className="field"><label>{t("photo")}</label><input value={f.photo} onChange={(e) => set("photo", e.target.value)} placeholder="https://..." /></div>
      <div className="field"><label>{t("openingHours")}</label><input value={f.openingHours} onChange={(e) => set("openingHours", e.target.value)} placeholder="10:00-20:00" /></div>
      <div className="field"><label>{tf("description")}</label><textarea rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder={practice ? tp("descriptionPlaceholder") : t("descriptionPlaceholder")} /></div>
      <div className="field"><label>{tf("yourName")}</label><input value={f.submittedBy} onChange={(e) => set("submittedBy", e.target.value)} placeholder={tf("yourNamePlaceholder")} /></div>
      <div className="submit-foot">
        <button className="btn ghost" type="button" onClick={() => router.push(listPath)}>{tf("cancel")}</button>
        <button className="btn ghost" type="button" onClick={saveDraft}>{tf("saveDraft")}</button>
        <button className="btn" type="button" disabled={busy} onClick={submit}>{busy ? tf("submitting") : tf("submit")}</button>
      </div>
    </div>
  );
}
