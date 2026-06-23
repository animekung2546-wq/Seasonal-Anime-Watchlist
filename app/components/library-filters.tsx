import Link from "next/link";

import { statuses } from "@/lib/anime";
import { seasons } from "@/lib/catalog-filters";
import { currentSeason } from "@/lib/dashboard";
import type { LibraryFilters as Filters } from "@/lib/library";

const statusLabels: Record<string, string> = {
  PLANNING: "วางแผนดู", WATCHING: "กำลังดู", COMPLETED: "ดูจบแล้ว",
  ON_HOLD: "พักไว้", DROPPED: "เลิกดู",
};
const seasonLabels: Record<string, string> = {
  WINTER: "ฤดูหนาว", SPRING: "ฤดูใบไม้ผลิ", SUMMER: "ฤดูร้อน", FALL: "ฤดูใบไม้ร่วง",
};

export function LibraryFilters({ filters }: { filters: Filters }) {
  const maximumYear = currentSeason(new Date()).year + 2;
  return (
    <form className="catalog-form catalog-control-strip library-filter-form" method="get" action="/library">
      <div className="field">
        <label htmlFor="library-status">สถานะ</label>
        <select id="library-status" name="status" defaultValue={filters.status ?? ""}>
          <option value="">ทั้งหมด</option>
          {statuses.map((value) => <option value={value} key={value}>{statusLabels[value]}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="library-season">ฤดูกาล</label>
        <select id="library-season" name="season" defaultValue={filters.season ?? ""}>
          <option value="">ทั้งหมด</option>
          {seasons.map((value) => <option value={value} key={value}>{seasonLabels[value]}</option>)}
        </select>
      </div>
      <div className="field field-year">
        <label htmlFor="library-year">ปี</label>
        <input id="library-year" name="year" type="number" min="1960" max={maximumYear} defaultValue={filters.year ?? ""} placeholder="ทั้งหมด" inputMode="numeric" />
      </div>
      <button className="catalog-submit" type="submit">กรองรายการ</button>
      <Link className="clear-filters" href="/library">ล้างตัวกรอง</Link>
    </form>
  );
}
