# Seasonal Anime Tracker: Design Specification

วันที่: 22 มิถุนายน 2026  
สถานะ: อนุมัติขอบเขตสำหรับ MVP

## 1. เป้าหมาย

สร้างเว็บสำหรับผู้ใช้หลายคนเพื่อติดตามอนิเมะประจำซีซัน ผู้ใช้ค้นหาเรื่องจาก AniList เพิ่มเข้ารายการส่วนตัว บันทึกตอนล่าสุด ให้คะแนน และเขียนโน้ตวิเคราะห์ส่วนตัวได้ ระบบเผยแพร่เฉพาะคะแนนเฉลี่ยกับจำนวนผู้ให้คะแนน

ระบบรันเป็น Next.js monolith บนเซิร์ฟเวอร์เดียวและเก็บ SQLite ไว้ใน persistent volume ขอบเขตนี้รองรับผู้ใช้หลักสิบถึงหลักร้อย

## 2. ขอบเขต MVP

### 2.1 บัญชีผู้ใช้

- ผู้ใช้สมัครและเข้าสู่ระบบด้วย Email + Password ได้
- ผู้ใช้เข้าสู่ระบบด้วย Google ได้
- ระบบเชื่อมวิธีเข้าสู่ระบบเข้ากับบัญชีเดียวกันเมื่อ provider ยืนยันอีเมลเดียวกัน
- ผู้ใช้แก้ชื่อแสดงผลและรูปโปรไฟล์ได้
- ระบบแยก Library ความคืบหน้า คะแนน และโน้ตตามบัญชี
- ระบบเก็บรหัสผ่านเป็น password hash เท่านั้น

### 2.2 ค้นหาอนิเมะ

- ผู้ใช้เลือกปีและซีซัน Winter, Spring, Summer หรือ Fall ได้
- ผู้ใช้ค้นหาด้วยชื่อและกรองประเภทหรือสถานะการฉายได้
- เซิร์ฟเวอร์ค้นข้อมูลจาก AniList GraphQL API
- ผลการค้นหาแสดงชื่อ ภาพปก จำนวนตอน ซีซัน ปี และสถานะการฉาย
- ระบบบันทึก snapshot ลง SQLite เมื่อผู้ใช้คนแรกเพิ่มเรื่องนั้น
- `anilistId` เป็น unique key ป้องกันอนิเมะซ้ำ
- ระบบไม่ทำ mirror ฐานข้อมูล AniList ทั้งชุด

### 2.3 Library และ Episode Tracker

- ผู้ใช้เพิ่มอนิเมะหนึ่งเรื่องเข้ารายการส่วนตัวได้ครั้งเดียว
- สถานะที่รองรับคือ `PLANNING`, `WATCHING`, `COMPLETED`, `ON_HOLD` และ `DROPPED`
- ผู้ใช้เพิ่มหรือลดตอนล่าสุดครั้งละหนึ่งตอน หรือกรอกเลขตอนโดยตรงได้
- เลขตอนต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป
- เมื่อ AniList ระบุจำนวนตอน ระบบไม่รับค่าที่เกินจำนวนตอน
- เมื่อผู้ใช้ดูครบทุกตอน ระบบเสนอให้เปลี่ยนสถานะเป็น `COMPLETED` แต่ไม่เปลี่ยนเอง
- Dashboard แสดงรายการสถานะ `WATCHING` ของผู้ใช้ที่เข้าสู่ระบบ
- My Library กรองตามสถานะ ปี และซีซันได้

### 2.4 คะแนน

- ผู้ใช้ให้คะแนนจำนวนเต็ม 1 ถึง 10 หรือเว้นว่างได้
- ผู้ใช้แก้หรือลบคะแนนของตนได้
- หน้าอนิเมะแสดงค่าเฉลี่ยจากคะแนนที่ไม่เป็นค่าว่างและจำนวนผู้ให้คะแนน
- API และ UI ไม่เปิดเผยคะแนนรายคนหรือรายชื่อผู้ให้คะแนน
- ระบบไม่รวมรายการที่ยังไม่ให้คะแนนในการคำนวณค่าเฉลี่ย

### 2.5 โน้ตส่วนตัว

- ผู้ใช้สร้าง แก้ และลบโน้ตข้อความธรรมดาของแต่ละเรื่องได้
- เจ้าของรายการเท่านั้นที่อ่านหรือแก้โน้ตได้
- ระบบไม่แสดงโน้ตใน endpoint สาธารณะหรือข้อมูลคะแนนรวม
- MVP ไม่รองรับ rich text, ไฟล์แนบ หรือประวัติการแก้ไข

## 3. หน้าจอ

### Dashboard

แสดงอนิเมะสถานะ `WATCHING` เป็นการ์ด แต่ละการ์ดมีภาพปก ชื่อ ตอนล่าสุด จำนวนตอน ปุ่ม `-1` และ `+1` รวมถึงทางลัดไปหน้ารายละเอียด

### Discover

มีตัวเลือกปีและซีซัน ช่องค้นหา และตัวกรอง ผลลัพธ์จาก AniList เพิ่มเข้า Library ได้โดยไม่ต้องเปิดฟอร์มกรอกข้อมูลเอง

### My Library

แสดงรายการของผู้ใช้พร้อมตัวกรองสถานะ ปี และซีซัน การ์ดแต่ละเรื่องแสดงความคืบหน้าและคะแนนส่วนตัว

### Anime Detail

แสดง snapshot จาก AniList ตัวควบคุมสถานะและตอน คะแนนส่วนตัว คะแนนเฉลี่ย จำนวนผู้ให้คะแนน และช่องโน้ตส่วนตัว

### Authentication และ Profile

มีหน้า Login, Register และ Profile พื้นฐาน หน้า Profile ให้แก้ชื่อแสดงผลและรูปโปรไฟล์

## 4. สถาปัตยกรรม

- Next.js App Router ดูแลหน้าเว็บ server rendering และ mutation ฝั่งเซิร์ฟเวอร์
- โมดูล authentication รองรับ credentials และ Google OAuth
- SQLite เก็บข้อมูลบัญชี session อนิเมะ และรายการส่วนตัว
- โค้ดฝั่งเซิร์ฟเวอร์เรียก AniList เพื่อไม่ให้ browser พึ่งพา API โดยตรง
- ระบบอ่านและแก้ Library จาก SQLite ต่อได้เมื่อ AniList timeout หรือล่ม
- เซิร์ฟเวอร์ทำ authorization ทุกครั้งก่อนอ่านหรือแก้ข้อมูลส่วนตัว

MVP ใช้ process เดียวและฐานข้อมูลไฟล์เดียว ระบบไม่รองรับ horizontal scaling เพราะหลาย instance ไม่ควรเขียน SQLite ไฟล์เดียวผ่าน network filesystem

## 5. แบบจำลองข้อมูล

### User

- `id`
- `email` แบบ unique
- `passwordHash` nullable สำหรับบัญชี Google-only
- `displayName`
- `imageUrl` nullable
- `createdAt`, `updatedAt`

### Account และ Session

เก็บ provider identity และ session ตามรูปแบบที่ authentication library ต้องใช้ provider identity ต้อง unique ต่อ provider

### Anime

- `id`
- `anilistId` แบบ unique
- `titleRomaji`, `titleEnglish`, `titleNative`
- `coverImageUrl`
- `totalEpisodes` nullable
- `season`, `seasonYear`
- `format`, `airingStatus`
- `syncedAt`

### UserAnime

- `id`
- `userId` อ้างถึง User
- `animeId` อ้างถึง Anime
- `status`
- `currentEpisode` ค่าเริ่มต้น 0
- `score` nullable
- `privateNote` nullable
- `createdAt`, `updatedAt`
- unique constraint ที่ `(userId, animeId)`
- check constraints สำหรับ `currentEpisode >= 0` และ `score BETWEEN 1 AND 10`

## 6. การไหลของข้อมูล

### เพิ่มอนิเมะ

1. ผู้ใช้ค้นหาจาก Discover
2. เซิร์ฟเวอร์เรียก AniList และส่งเฉพาะฟิลด์ที่ UI ใช้
3. ผู้ใช้กดเพิ่ม
4. เซิร์ฟเวอร์ตรวจ session และตรวจข้อมูลตอบกลับจาก AniList
5. เซิร์ฟเวอร์ upsert `Anime` ด้วย `anilistId` แล้วสร้าง `UserAnime`
6. unique constraint ป้องกันการเพิ่มซ้ำจากการกดพร้อมกัน

### อัปเดตความคืบหน้า

1. ผู้ใช้ส่งตอนล่าสุดและสถานะ
2. เซิร์ฟเวอร์ตรวจว่า `UserAnime.userId` ตรงกับ session
3. เซิร์ฟเวอร์ตรวจค่าตอนกับ `totalEpisodes`
4. SQLite บันทึกค่าแล้ว UI แสดงผลใหม่

### แสดงคะแนนรวม

เซิร์ฟเวอร์คำนวณ `AVG(score)` และ `COUNT(score)` จาก `UserAnime` ของเรื่องนั้น แล้วส่งกลับเฉพาะสองค่านี้

## 7. การจัดการข้อผิดพลาด

- AniList timeout หรือ error: แสดงข้อความให้ลองใหม่และไม่กระทบ Library ที่บันทึกแล้ว
- AniList rate limit: แจ้งให้รอแล้วลองใหม่ ระบบไม่วน retry อัตโนมัติ
- session หมดอายุ: ส่งผู้ใช้กลับหน้า Login และไม่ทำ mutation
- ค่า episode หรือ score ไม่ถูกต้อง: ปฏิเสธคำขอและแสดงข้อความใกล้ช่องกรอก
- เพิ่มเรื่องซ้ำ: คืนรายการเดิมแทนการสร้างแถวใหม่
- SQLite เขียนไม่สำเร็จ: mutation ล้มเหลวทั้งชุดและ UI คงค่าก่อนหน้า

## 8. ความปลอดภัยและความเป็นส่วนตัว

- mutation ทุกตัวตรวจ session และ ownership ฝั่งเซิร์ฟเวอร์
- ระบบ hash รหัสผ่านด้วยอัลกอริทึมสำหรับ password hashing ที่ authentication library รองรับ
- ระบบตั้งค่า cookie เป็น `HttpOnly`, `Secure` ใน production และ `SameSite=Lax`
- OAuth callback ยอมรับ redirect URL ที่กำหนดไว้เท่านั้น
- ระบบไม่ log รหัสผ่าน token session หรือข้อความโน้ต
- endpoint คะแนนรวมเลือกเฉพาะ aggregate fields

## 9. การติดตั้งและดูแล

- deploy เป็น Next.js instance เดียวบน VPS หรือบริการที่ mount persistent volume ได้
- เก็บไฟล์ SQLite นอก image และ release directory
- เปิด SQLite WAL mode
- สำรองฐานข้อมูลอย่างน้อยวันละครั้งและเก็บสำเนาไว้นอก volume หลัก
- ทดสอบ restore จาก backup ก่อนเปิดให้ผู้ใช้จริง
- Google OAuth ต้องมี production callback URL ตรงกับโดเมนที่ใช้งาน

## 10. Acceptance Criteria

- ผู้ใช้สมัครด้วยอีเมลและเข้าสู่ระบบด้วย Google ได้
- บัญชีสองบัญชีเห็น Library และโน้ตแยกจากกัน
- ผู้ใช้ค้นหา AniList และเพิ่มเรื่องโดยไม่สร้าง `Anime` หรือ `UserAnime` ซ้ำได้
- ระบบตรวจขอบเขตตอนและคะแนนก่อนบันทึก
- Dashboard แสดงเฉพาะรายการ `WATCHING` ของผู้ใช้ปัจจุบัน
- ผู้ใช้สร้าง แก้ และลบคะแนนกับโน้ตของตนได้
- คะแนนเฉลี่ยและจำนวนผู้ให้คะแนนถูกต้อง โดย response ไม่ระบุผู้ให้คะแนน
- Library เดิมยังอ่านและแก้ได้เมื่อ AniList ใช้งานไม่ได้
- restart server แล้วข้อมูลยังอยู่
- หน้าหลักใช้งานได้ด้วยมือถือ เดสก์ท็อป และคีย์บอร์ด

## 11. การทดสอบขั้นต่ำ

- authorization: ผู้ใช้ A อ่านหรือแก้ `UserAnime` ของผู้ใช้ B ไม่ได้
- episode validation: ไม่รับค่าติดลบหรือเกิน `totalEpisodes`
- rating aggregate: ค่าเฉลี่ยและจำนวนไม่นับคะแนนว่าง และไม่คืนคะแนนรายคน
- duplicate handling: เพิ่ม AniList ID เดิมซ้ำแล้วไม่สร้างข้อมูลซ้ำ
- AniList failure: หน้า Library และ mutation ของรายการเดิมยังทำงานได้

## 12. สิ่งที่ไม่อยู่ใน MVP

- comment, follow, activity feed และ notification
- recommendation engine
- admin panel และ moderation workflow
- password reset ทางอีเมลและ email verification
- import/export
- rich-text notes, ไฟล์แนบ และประวัติการแก้ไข
- offline mode, native mobile app และ deployment หลาย instance

เพิ่มความสามารถเหล่านี้เมื่อมีพฤติกรรมผู้ใช้หรือข้อกำหนดการดูแลระบบยืนยันว่าจำเป็น
