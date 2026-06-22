"use client";

import { useState } from "react";
import { linkGoogleAccount } from "@/lib/auth-client";

export function GoogleLinkButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function link() {
    setPending(true); setError("");
    try { await linkGoogleAccount(); } catch { setError("ไม่สามารถเริ่มเชื่อมบัญชี Google ได้"); setPending(false); }
  }
  return <div><button type="button" onClick={link} disabled={pending}>{pending ? "กำลังไปยัง Google…" : "เชื่อมบัญชี Google"}</button><p className="form-feedback error" aria-live="polite" role={error ? "alert" : "status"}>{error}</p></div>;
}
