"use client";

import dynamic from "next/dynamic";
import type { RepeatForm } from "@/lib/recurrence";

/**
 * Loads the form in the browser only (ssr: false): it reads the saved draft from
 * localStorage while rendering, which the server can't do.
 */
const SubmitEventForm = dynamic(() => import("./SubmitEventForm"), { ssr: false });

export default function SubmitEventPage({ kind }: { kind: RepeatForm["kind"] }) {
  return <SubmitEventForm kind={kind} />;
}
