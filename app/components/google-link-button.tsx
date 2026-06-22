"use client";

import { useState } from "react";
import { linkGoogleAccount } from "@/lib/auth-client";
import { linkGoogleWithFeedback } from "@/lib/auth-ui";

export function GoogleLinkButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function link() {
    setPending(true); setError("");
    setError(await linkGoogleWithFeedback(() => linkGoogleAccount(), () => setPending(false)));
  }
  return <div><button type="button" onClick={link} disabled={pending}>{pending ? "กำลังไปยัง Google…" : "เชื่อมบัญชี Google"}</button><p className="form-feedback error" aria-live="polite" role={error ? "alert" : "status"}>{error}</p></div>;
}
