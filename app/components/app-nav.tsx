import Link from "next/link";
import { headers } from "next/headers";
import { connection } from "next/server";

import { signOutAction } from "@/app/actions/account";
import { ActiveNavLink } from "@/app/components/active-nav-link";
import { getAuth } from "@/lib/auth";

const appLinks = [
  ["แดชบอร์ด", "/"],
  ["ค้นหา", "/discover"],
  ["คลังของฉัน", "/library"],
  ["โปรไฟล์", "/profile"],
] as const;

export async function AppNav() {
  await connection();
  const session = await getAuth().api.getSession({ headers: await headers() });

  return (
    <nav className="app-nav" aria-label="เมนูหลัก">
      <Link className="wordmark" href="/" aria-label="Seasonal Anime Tracker หน้าหลัก">
        <span aria-hidden="true">SAT</span>
        <span>Seasonal<br />Watch Desk</span>
      </Link>

      {session ? (
        <div className="nav-cluster">
          <div className="nav-links">
            {appLinks.map(([label, href]) => (
              <ActiveNavLink href={href} key={href}>{label}</ActiveNavLink>
            ))}
          </div>
          <form action={signOutAction}>
            <button className="nav-signout" type="submit">ออกจากระบบ</button>
          </form>
        </div>
      ) : (
        <div className="nav-links nav-auth">
          <Link href="/login">เข้าสู่ระบบ</Link>
          <Link className="nav-register" href="/register">สร้างบัญชี</Link>
        </div>
      )}
    </nav>
  );
}
