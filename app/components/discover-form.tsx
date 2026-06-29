import { airingStatuses, mediaFormats, seasons } from "@/lib/catalog-filters";
import { currentSeason } from "@/lib/dashboard";

const seasonLabels = {
  WINTER: "ฤดูหนาว",
  SPRING: "ฤดูใบไม้ผลิ",
  SUMMER: "ฤดูร้อน",
  FALL: "ฤดูใบไม้ร่วง",
} as const;

const formatLabels = {
  TV: "ทีวี",
  TV_SHORT: "ทีวีตอนสั้น",
  MOVIE: "ภาพยนตร์",
  SPECIAL: "ตอนพิเศษ",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "มิวสิกวิดีโอ",
} as const;

const airingStatusLabels = {
  FINISHED: "ฉายจบแล้ว",
  RELEASING: "กำลังฉาย",
  NOT_YET_RELEASED: "ยังไม่ฉาย",
  CANCELLED: "ยกเลิก",
  HIATUS: "พักการฉาย",
} as const;

export function DiscoverForm({
  search,
  season,
  year,
  format,
  airingStatus,
  airingStatusMode = "manual",
}: {
  search: string;
  season?: string;
  year?: number;
  format?: string;
  airingStatus?: string;
  airingStatusMode?: "automatic" | "manual";
}) {
  const maximumYear = currentSeason(new Date()).year + 2;
  const selectedAiringStatus = airingStatusMode === "automatic" ? "DEFAULT" : airingStatus;
  return (
    <form className="catalog-form catalog-control-strip" method="get" action="/discover">
      <div className="field field-search">
        <label htmlFor="discover-search">ชื่ออนิเมะ</label>
        <input id="discover-search" name="search" type="search" defaultValue={search} maxLength={100} placeholder="เช่น Frieren" />
      </div>
      <div className="field">
        <label htmlFor="discover-season">ฤดูกาล</label>
        <select id="discover-season" name="season" defaultValue={season}>
          <option value="">ทุกฤดู</option>
          {seasons.map((value) => <option key={value} value={value}>{seasonLabels[value]}</option>)}
        </select>
      </div>
      <div className="field field-year">
        <label htmlFor="discover-year">ปี</label>
        <input id="discover-year" name="year" type="number" min="1960" max={maximumYear} defaultValue={year} inputMode="numeric" placeholder="ไม่ระบุ" />
      </div>
      <div className="field">
        <label htmlFor="discover-format">รูปแบบ</label>
        <select id="discover-format" name="format" defaultValue={format}>
          <option value="">ทั้งหมด</option>
          {mediaFormats.map((value) => <option key={value} value={value}>{formatLabels[value]}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="discover-airing-status">สถานะการฉาย</label>
        <select id="discover-airing-status" name="airingStatus" defaultValue={selectedAiringStatus}>
          <option value="DEFAULT">ค่าเริ่มต้นอัตโนมัติ</option>
          <option value="">ทั้งหมด</option>
          {airingStatuses.map((value) => <option key={value} value={value}>{airingStatusLabels[value]}</option>)}
        </select>
      </div>
      <button className="catalog-submit" type="submit">ค้นหา <span aria-hidden="true">→</span></button>
    </form>
  );
}
