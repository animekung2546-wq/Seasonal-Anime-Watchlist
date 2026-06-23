# Cinema Noir UI Refresh Design

วันที่: 23 มิถุนายน 2026  
สถานะ: ผู้ใช้อนุมัติ

## เป้าหมาย

รีเฟรช UI ทุกหน้าให้ดูพรีเมียมขึ้นโดยคงโครงสร้าง dark editorial เดิม งานนี้เน้นสี ฟอนต์ การ์ด และลำดับสายตา ฟังก์ชัน auth, AniList, Episode Tracker, คะแนน และโน้ตต้องทำงานเหมือนเดิม

## ทิศทางที่เลือก

ผู้ใช้เลือก `Cinema Noir` จากสามแนวทาง และเลือก Dashboard แบบ `Spotlight + Queue`

- Refined Editorial: ต่อรายละเอียดจากระบบเดิมและเปลี่ยน layout น้อย
- Cinema Noir: ใช้โปสเตอร์ แสง coral และหัวเรื่องขนาดใหญ่แบบโปรแกรมฉายหนัง
- Modern Editorial: ลดความแฟชั่นและเพิ่มรูปแบบ dashboard ทั่วไป

Cinema Noir ตรงกับเป้าหมายด้านความพรีเมียมและการ์ดอนิเมะมากที่สุด

## Visual System

### สี

- Background: `#08090d`
- Surface: `#17181d`
- Raised surface: `#1d1f25`
- Ivory text: `#f5efe5`
- Muted text: `#aaa8a1`
- Coral accent: `#ff6245`
- Dark coral: `#a83725`
- Secondary sage: ใช้เฉพาะข้อมูลรองและ success state

หน้าจอใช้ radial light ใกล้มุมบน เส้นบางแบบ letterbox และเงานุ่มใต้ spotlight ระบบไม่ใช้ glow กับข้อความทั่วไป

### ตัวอักษร

- ใช้ Geist Sans สำหรับ UI และเนื้อหาภาษาไทย
- ใช้ Geist Mono สำหรับ label, season, episode และ metadata
- ใช้ Georgia เฉพาะคำเน้นในหัวเรื่อง
- ไม่เพิ่ม web font หรือ dependency ใหม่

### Motion

- Page content ใช้ fade และ slide ระยะสั้น
- Poster ใช้ scale เล็กน้อยเมื่อ hover
- Progress ใช้ transition สั้นและไม่กระพริบ
- `prefers-reduced-motion` ปิด animation และ smooth scrolling

## Layout รายหน้า

### Dashboard

รายการ `WATCHING` แรกเป็น Spotlight ขนาดใหญ่ มีโปสเตอร์ ชื่อ ความคืบหน้า และปุ่มเพิ่มหรือลดตอน รายการถัดไปแสดงเป็น Queue cards ที่กระชับกว่า

ถ้าไม่มีรายการ ระบบใช้ empty state แบบ screening card พร้อม CTA ไป Discover บนมือถือ Spotlight เรียงโปสเตอร์เหนือเนื้อหา และ Queue ใช้หนึ่งคอลัมน์โดยไม่เกิด horizontal overflow

### Discover

หัวหน้าใช้ข้อความแบบโปรแกรมฉาย Filter bar อยู่บน surface เดียวกันและคง native form controls ผลลัพธ์ใช้ poster grid ที่โปสเตอร์เด่นกว่าข้อมูล เมตาแสดง season, format, episode และ airing status เท่าที่จำเป็น

### Library

Filter bar ใช้รูปแบบเดียวกับ Discover การ์ดเน้นโปสเตอร์ สถานะ ความคืบหน้า และคะแนนส่วนตัว สีสถานะไม่แทนความหมายเพียงอย่างเดียว

### Anime Detail

Desktop วางโปสเตอร์ใหญ่ด้านซ้ายและหัวเรื่องพร้อมสถิติด้านขวา ส่วน Episode, Status, Rating และ Note เป็น control console ด้านล่าง Mobile เรียงเป็นคอลัมน์เดียว

### Login และ Register

ใช้ centered panel บนฉากดำ ลดเอฟเฟกต์เพื่อให้กรอกข้อมูลง่าย ปุ่มหลักใช้ coral และ error อยู่ใกล้ฟอร์ม ทั้งสองหน้าต้องเข้ากับ navigation และ visual tokens ชุดเดียวกัน

### Profile

ใช้ profile panel ที่เรียบกว่า Dashboard แยกข้อมูลบัญชี วิธีเข้าสู่ระบบ ฟอร์มแก้โปรไฟล์ และ Google linking ด้วยเส้นแบ่ง ไม่แสดง token หรือข้อมูล provider ที่ไม่จำเป็น

## Components

### AppNav

- พื้นหลังดำโปร่งและเส้นล่างบาง
- Wordmark แบบ compact cinema label
- Active state ใช้ coral underline
- Navigation ยังคง touch target อย่างน้อย 44px

### AnimeCard

รองรับ `spotlight` และ `queue` variant จากข้อมูลเดิม Variant เปลี่ยน markup เท่าที่จำเป็นและไม่สร้าง component hierarchy เพิ่มโดยไม่มีผู้ใช้

### ProgressControls

คง Server Action และ ownership validation เดิม UI เพิ่ม progress bar, pending state และข้อความผลลัพธ์ที่อ่านด้วย screen reader ได้

### CatalogCard และ LibraryCard

ทั้งสองใช้ poster treatment และ metadata rhythm เดียวกัน แต่ Library แสดงข้อมูลส่วนตัว ส่วน Discover แสดงปุ่มเพิ่มเข้าคลัง

### Forms

ฟอร์มใช้ mono label, dark input และ coral focus ring Native input/select/textarea ยังคง validation และ keyboard behavior

## Data และ Error Flow

งานนี้ไม่เปลี่ยน schema, repository, Server Actions หรือ API การ redesign อ่านข้อมูลและเรียก action เดิม

- Pending state ต้อง disable action ที่เกี่ยวข้อง
- Error ใช้ข้อความ allowlist เดิมและแสดงใกล้ control
- Empty state มี next action ชัดเจน
- AniList outage ยังไม่กระทบ Library
- รูปปกที่ไม่ผ่าน allowlist ใช้ fallback เดิม

## Accessibility

- คง skip link และ landmark หนึ่งชุดต่อหน้า
- ทุก control มี label หรือ accessible name
- Focus ring ต้องเห็นชัดบนพื้นดำ
- สีข้อความผ่าน WCAG AA
- Touch target อย่างน้อย 44px
- Layout ใช้งานได้ด้วย keyboard ที่ 375px, 768px และ desktop
- Motion เคารพ `prefers-reduced-motion`

## Testing และ QA

- รัน `npm test`
- รัน `npm run lint`
- รัน `npx tsc --noEmit`
- รัน `npm run build`
- ใช้ browser QA ตรวจ Dashboard, Discover, Library, Anime Detail, Login, Register และ Profile
- ตรวจ desktop, tablet และมือถือ 375px
- ตรวจ overflow, focus order, pending/error feedback และ console warnings

## Acceptance Criteria

- ทุกหน้าดูเป็น Cinema Noir system เดียวกัน
- Dashboard แสดง Spotlight + Queue โดยไม่เปลี่ยนข้อมูลหรือ action
- สี ฟอนต์ การ์ด และฟอร์มดูพรีเมียมขึ้นและอ่านง่าย
- Desktop และ mobile ไม่มี horizontal overflow
- Auth, Episode Tracker, Status, Rating, Note, Discover และ Library ทำงานเหมือนก่อน redesign
- ไม่มี dependency UI, animation หรือ icon ใหม่
- Automated checks และ browser QA ผ่าน

## ไม่อยู่ในขอบเขต

- เปลี่ยน business logic หรือฐานข้อมูล
- เพิ่ม chart, social features หรือ recommendation
- เพิ่ม theme switcher
- เพิ่ม animation library, component framework หรือ icon package
- เปลี่ยน navigation structure และ route
