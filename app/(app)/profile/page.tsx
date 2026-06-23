import { headers } from "next/headers";
import Link from "next/link";

import { GoogleLinkButton } from "@/app/components/google-link-button";
import { ProfileForm } from "@/app/components/profile-form";
import { getAuth } from "@/lib/auth";
import { isGoogleAuthEnabled } from "@/lib/auth-options";
import { canLinkGoogle, hasGoogleLinkError } from "@/lib/profile";
import { requireUser } from "@/lib/session";

type ProfileSearchParams = Record<string, string | string[] | undefined>;

export default async function ProfilePage({ searchParams }: { searchParams: Promise<ProfileSearchParams> }) {
  const user = await requireUser();
  const googleLinkError = hasGoogleLinkError(await searchParams);
  let providerIds: string[] | null = null;
  try {
    const accounts = await getAuth().api.listUserAccounts({ headers: await headers() });
    providerIds = accounts.map((account) => account.providerId);
  } catch { /* Do not offer linking when account state cannot be verified. */ }
  const methods = providerIds?.map((provider) => provider === "credential" ? "อีเมลและรหัสผ่าน" : provider === "google" ? "Google" : "บัญชีภายนอก") ?? [];
  const showGoogleLink = providerIds !== null && canLinkGoogle(isGoogleAuthEnabled(), providerIds);
  return <div className="profile-shell"><header className="catalog-heading"><p className="eyebrow">ACCOUNT / PRIVATE</p><h1>โปรไฟล์<br /><em>ของคุณ</em></h1><p>ปรับชื่อและรูปที่ใช้ในโต๊ะติดตามส่วนตัวของคุณ</p></header>{googleLinkError && <div className="catalog-alert" role="alert"><p>เชื่อมบัญชี Google ไม่สำเร็จ กรุณาตรวจสอบบัญชีแล้วลองอีกครั้ง</p><Link className="detail-link" href="/profile">กลับไปหน้าโปรไฟล์</Link></div>}<div className="profile-account-grid"><section className="profile-panel" aria-labelledby="profile-details"><h2 id="profile-details">ข้อมูลบัญชี</h2><ProfileForm email={user.email} displayName={user.name} imageUrl={user.image ?? ""} /></section><section className="profile-panel" aria-labelledby="login-methods"><h2 id="login-methods">วิธีเข้าสู่ระบบ</h2>{methods.length ? <ul>{methods.map((method) => <li key={method}>{method}</li>)}</ul> : <p>ไม่สามารถตรวจสอบวิธีเข้าสู่ระบบได้ในขณะนี้</p>}{showGoogleLink && <div className="google-link"><p>การเชื่อมบัญชีเป็นการกระทำโดยชัดแจ้ง คุณต้องพิสูจน์ว่าควบคุมทั้งบัญชีที่ล็อกอินอยู่และ Google ที่ใช้อีเมลเดียวกัน ระบบจะไม่เชื่อมให้อัตโนมัติ</p><GoogleLinkButton /></div>}</section></div></div>;
}
