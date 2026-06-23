import Link from "next/link";

import { AnimeCard } from "@/app/components/anime-card";
import { currentSeason } from "@/lib/dashboard";
import { getDb } from "@/lib/db";
import { listWatching } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function DashboardPage() {
  const user = await requireUser();
  const watching = listWatching(getDb(), user.id);
  const [spotlight, ...queue] = watching;
  const now = currentSeason(new Date());

  return (
    <div className="dashboard-shell">
      <header className="dashboard-heading">
        <div>
          <p className="eyebrow">CURRENT SEASON · {now.year}</p>
          <h1>โต๊ะดูอนิเมะ<br /><em>{now.season}</em></h1>
        </div>
        <div className="season-note">
          <span className="season-count">{String(watching.length).padStart(2, "0")}</span>
          <p>เรื่องที่กำลังติดตาม<br />อัปเดตจังหวะการดูของคุณ</p>
        </div>
      </header>

      {watching.length === 0 ? (
        <section className="empty-desk" aria-labelledby="empty-title">
          <p aria-hidden="true">NO. 00</p>
          <div>
            <h2 id="empty-title">โต๊ะดูของคุณยังว่าง</h2>
            <p>เริ่มเลือกอนิเมะประจำซีซัน แล้วบันทึกทุกตอนที่ดูแบบสั้น กระชับ และเป็นส่วนตัว</p>
          </div>
          <Link href="/discover">ค้นหาอนิเมะ <span aria-hidden="true">→</span></Link>
        </section>
      ) : (
        <section className="screening-program" aria-labelledby="watching-title">
          <div className="section-rule">
            <h2 id="watching-title">กำลังดูอยู่</h2>
            <span>{watching.length} TITLES</span>
          </div>
          <AnimeCard anime={spotlight} index={0} variant="spotlight" key={spotlight.id} />
          {queue.length > 0 ? (
            <div className="screening-queue" role="list" aria-label="คิวเรื่องถัดไป">
              {queue.map((anime, index) => (
                <AnimeCard anime={anime} index={index + 1} variant="queue" key={anime.id} />
              ))}
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}
