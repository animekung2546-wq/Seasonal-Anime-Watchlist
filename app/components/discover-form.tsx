import { seasons } from "@/lib/catalog-filters";
import { currentSeason } from "@/lib/dashboard";

const seasonLabels = {
  WINTER: "ฤดูหนาว",
  SPRING: "ฤดูใบไม้ผลิ",
  SUMMER: "ฤดูร้อน",
  FALL: "ฤดูใบไม้ร่วง",
} as const;

export function DiscoverForm({
  search,
  season,
  year,
}: {
  search: string;
  season: string;
  year: number;
}) {
  const maximumYear = currentSeason(new Date()).year + 2;
  return (
    <form className="catalog-form" method="get" action="/discover">
      <div className="field field-search">
        <label htmlFor="discover-search">ชื่ออนิเมะ</label>
        <input id="discover-search" name="search" type="search" defaultValue={search} maxLength={100} placeholder="เช่น Frieren" />
      </div>
      <div className="field">
        <label htmlFor="discover-season">ฤดูกาล</label>
        <select id="discover-season" name="season" defaultValue={season}>
          {seasons.map((value) => <option key={value} value={value}>{seasonLabels[value]}</option>)}
        </select>
      </div>
      <div className="field field-year">
        <label htmlFor="discover-year">ปี</label>
        <input id="discover-year" name="year" type="number" min="1960" max={maximumYear} defaultValue={year} inputMode="numeric" />
      </div>
      <button className="catalog-submit" type="submit">ค้นหา <span aria-hidden="true">→</span></button>
    </form>
  );
}
