# 4. กฎธุรกิจ ความปลอดภัย และ Validation (Business Rules)

> อ่านเสร็จแล้วต้องตอบได้: "ระบบมีกฎอะไรบ้าง ทำไมถึงทำแบบนี้ กัน hack ยังไง"

## สารบัญ
- [4.1 กฎการจองห้อง](#41-กฎการจองห้อง)
- [4.2 สิทธิ์ตามบทบาท (Authorization)](#42-สิทธิ์ตามบทบาท-authorization)
- [4.3 Validation (ตรวจข้อมูล)](#43-validation-ตรวจข้อมูลก่อนบันทึก)
- [4.4 ความปลอดภัย (Security)](#44-ความปลอดภัย-security)
- [4.5 Concurrency Control (ป้องกันปัญหาพร้อมกัน)](#45-concurrency-control-ป้องกันปัญหาพร้อมกัน)
- [4.6 Foreign Key Constraints](#46-foreign-key-constraints-กันข้อมูลเสียหาย)
- [4.7 CHECK Constraints](#47-check-constraints-กันค่าผิดประเภท)

---

## 4.1 กฎการจองห้อง

| กฎ | ค่า | อยู่ที่ไหนในโค้ด |
|---|---|---|
| เวลาเปิดให้จอง | 08:00 - 20:00 น. | constants.ts (OPEN_HOUR, CLOSE_HOUR) |
| จองล่วงหน้าได้ | ไม่เกิน 14 วัน | constants.ts (MAX_ADVANCE_DAYS) |
| จองครั้งละ | 1-4 ชั่วโมง ต้นชั่วโมงเท่านั้น | constants.ts (DURATION_OPTIONS) |
| จำนวนผู้เข้าร่วม | ต้องไม่เกินความจุห้อง | api/reservations/route.ts |
| ห้ามจองเวลาที่ผ่านแล้ว | ตรวจ startAt < new Date() | api/reservations/route.ts |
| ห้ามจองห้องปิดปรับปรุง | ตรวจ status !== 'MAINTENANCE' | api/reservations/route.ts |
| ห้ามจองทับช่วงเวลา | SELECT COUNT ในธุรกรรม | db.ts (createReservationAtomically) |
| ใบจองเริ่มต้นเป็น PENDING | status = 'PENDING' เสมอ | db.ts (INSERT) |

## 4.2 สิทธิ์ตามบทบาท (Authorization)

### ใครทำอะไรได้บ้าง

| การกระทำ | STUDENT | TEACHER | STAFF | ADMIN |
|---|---|---|---|---|
| สมัครใช้งาน | ได้ | ได้ | ได้ | ได้ |
| เข้าสู่ระบบ | ได้ | ได้ | ได้ | ได้ |
| ดูห้องว่าง | ได้ | ได้ | ได้ | ได้ |
| จองห้อง | ได้ | ได้ | ได้ | ได้ |
| ดูการจองของตัวเอง | ได้ | ได้ | ได้ | ได้ |
| ยกเลิกการจองของตัวเอง | ได้ | ได้ | ได้ | ได้ |
| อนุมัติ/ปฏิเสธคำขอจอง | ไม่ได้ | ไม่ได้ | ไม่ได้ | **ได้** |
| ยกเลิกการจองของคนอื่น | ไม่ได้ | ไม่ได้ | ไม่ได้ | **ได้** |
| จัดการอาคาร/ห้อง | ไม่ได้ | ไม่ได้ | ไม่ได้ | **ได้** |

### ตรวจสิทธิ์ตรงไหน

**หน้าเว็บ (Frontend)**:
- `requireUser(returnTo)` ใน auth.ts - ถ้ายังไม่เข้าสู่ระบบ redirect ไปหน้า login
- `requireAdmin(returnTo)` ใน auth.ts - ถ้าไม่ใช่ ADMIN redirect ไปหน้าแรก

**API (Backend)**:
- `getCurrentUser()` ใน auth.ts - อ่าน cookie ค้นผู้ใช้จากฐานข้อมูล
- API route ทุกตัวตรวจ `if (!user)` ก่อนทำงาน
- API admin ตรวจ `if (user.role !== "ADMIN")` ก่อนทำงาน

**จุดสำคัญ**: ตรวจสิทธิ์ทั้งฝั่ง Frontend (ซ่อนปุ่ม) และ Backend (ปฏิเสธ API)
  เพราะคนสามารถเรียก API ตรงได้โดยไม่ผ่านหน้าเว็บ ถ้าตรวจแค่ Frontend ก็ bypass ได้

## 4.3 Validation (ตรวจข้อมูลก่อนบันทึก)

ทุกข้อมูลที่รับจากผู้ใช้ต้องผ่าน **Zod schema** ก่อนถึงฐานข้อมูล

### ฟอร์มสมัครใช้งาน (registerSchema)

| ฟิลด์ | กฎ |
|---|---|
| userId | ตัวเลข 10 หลักเท่านั้น (regex `^\d{10}$`) |
| fullName | 2-100 ตัวอักษร ตัดช่องว่างหัวท้าย |
| email | รูปแบบอีเมลถูกต้อง ไม่เกิน 120 ตัว เก็บตัวพิมพ์เล็ก |
| phone | ไม่เกิน 20 ตัว (ไม่บังคับ) |
| password | 8-72 ตัวอักษร (bcrypt ใช้ได้ไม่เกิน 72 ไบต์) |
| facultyId | ตัวเลขจำนวนเต็มบวก |

### ฟอร์มจองห้อง (reservationSchema)

| ฟิลด์ | กฎ |
|---|---|
| roomCode | 1-20 ตัวอักษร |
| purpose | 3-200 ตัวอักษร |
| date | รูปแบบ YYYY-MM-DD ที่มีอยู่จริง (กัน 2026-02-31) |
| startTime | ต้นชั่วโมง HH:00 ช่วง 08:00-19:00 |
| endTime | ต้นชั่วโมง HH:00 ต้องหลัง startTime ไม่เกิน CLOSE_HOUR |
| attendees | จำนวนเต็มบวก |

**กฎเพิ่มเติมของ Zod (refine)**:
- endTime ต้องหลัง startTime
- ต้องอยู่ในช่วง 08:00-20:00
- ระยะเวลาไม่เกิน 4 ชั่วโมง

## 4.4 ความปลอดภัย (Security)

### SQL Injection Protection

ทุกค่าจากผู้ใช้ผ่าน prepared statement (?) ไม่มี string concatenation

```typescript
// ตัวอย่างในระบบ (ถูก):
conn().prepare("SELECT * FROM users WHERE user_id = ?").get(userId);

// ถ้าเขียนแบบนี้จะโดน SQL Injection (ไม่ได้ทำ):
conn().prepare("SELECT * FROM users WHERE user_id = '" + userId + "'");
```

**ถ้าอาจารย์ถาม "SQL Injection คืออะไร"** - ตอบว่า: ถ้าต่อ string ตรง ผู้ใช้กรอก `' OR 1=1 --` เป็นรหัส จะกลายเป็น
  `SELECT * FROM users WHERE user_id = '' OR 1=1 --'`
  ซึ่งคืนผู้ใช้ทุกคน ใช้ prepared statement (?) กันได้เพราะค่าจะถูก escape โดยอัตโนมัติ

### Password Hashing

```typescript
// ตอนสมัคร:
const hash = await bcrypt.hash(password, 10);  // hash ด้วย bcrypt, 10 rounds

// ตอนเข้าสู่ระบบ:
const match = await bcrypt.compare(inputPassword, user.passwordHash);
```

- ไม่เก็บรหัสผ่านเป็น plaintext
- bcrypt ใส่ salt อัตโนมัติ รหัสเดียวกัน hash ออกมาไม่เหมือนกัน
- แม้ฐานข้อมูลรั่ว ก็ไม่เห็นรหัสผ่านจริง

### Session (Cookie)

```typescript
cookieStore.set(SESSION_COOKIE, userId, {
  httpOnly: true,    // JavaScript ในเบราว์เซอร์อ่าน cookie ไม่ได้ (กัน XSS)
  sameSite: "lax",   // ส่ง cookie เฉพาะ request จากเว็บเดียวกัน (กัน CSRF)
  path: "/",
  maxAge: 60 * 60 * 24 * 7,  // หมดอายุใน 7 วัน
});
```

**httpOnly: true** - สำคัญที่สุด ทำให้ XSS attack อ่าน cookie ไม่ได้
**sameSite: "lax"** - เว็บอื่นทำ POST request มา cookie จะไม่ถูกส่ง กัน CSRF

**ข้อจำกัด** (เพราะเป็นระบบเพื่อการศึกษา):
- session เก็บแค่ userId ใน cookie ระบบจริงควรใช้ session ID ที่เข้ารหัสแล้ว
- ไม่มี rate limiting (จำกัดจำนวน request)
- ไม่มี 2FA (ยืนยันตัวตน 2 ชั้น)

## 4.5 Concurrency Control (ป้องกันปัญหาพร้อมกัน)

### ปัญหา: จองซ้อน (Double Booking)

ถ้าคน A และคน B กดจองห้องเดียวกัน เวลาเดียวกัน พร้อมกัน:
  - ทั้งคู่อ่าน "ไม่มีใครจอง"
  - ทั้งคู่ INSERT ใบจอง
  - ผลลัพธ์: จองซ้อน!

**วิธีแก้**: ใช้ `BEGIN IMMEDIATE` ล็อกฐานข้อมูลตั้งแต่เริ่มธุรกรรม
  คนที่สองต้องรอจนคนแรก COMMIT แล้วจึงอ่าน จะเห็นใบจองของคนแรก

### ปัญหา: อนุมัติซ้ำ (Race Condition)

ถ้า ADMIN 2 คนกดอนุมัติใบจองเดียวกันพร้อมกัน:
  - คนแรก UPDATE สำเร็จ status เป็น APPROVED
  - คนที่สอง WHERE status = 'PENDING' ไม่ตรง (เป็น APPROVED แล้ว) changes = 0

**วิธีแก้**: UPDATE มี `WHERE status = 'PENDING'` เป็นเงื่อนไข ถ้า status ไม่ใช่ PENDING แล้ว จะแก้ไม่ได้ ตรวจจาก `changes > 0`

### ปัญหา: ยกเลิกซ้ำ

เหมือนกัน: UPDATE มี `WHERE status IN ('PENDING', 'APPROVED')` คนที่สองจะ changes = 0

## 4.6 Foreign Key Constraints (กันข้อมูลเสียหาย)

**ตัวอย่าง 1**: ลบห้อง A1-101 ที่มีประวัติจอง
  ```
  DELETE FROM rooms WHERE room_code = 'A1-101'
  -> ERROR: FOREIGN KEY constraint failed
  -> เพราะตาราง reservations อ้าง room_code = 'A1-101' อยู่
  -> ระบบตรวจก่อนแล้วแจ้ง: "ห้องนี้มีประวัติการจอง ลบไม่ได้"
  ```

**ตัวอย่าง 2**: ลบอาคาร A1 ที่ยังมีห้อง
  ```
  DELETE FROM buildings WHERE building_id = 1
  -> ERROR: FOREIGN KEY constraint failed
  -> เพราะตาราง rooms อ้าง building_id = 1 อยู่
  -> ระบบตรวจก่อนแล้วแจ้ง: "อาคารนี้ยังมีห้อง ลบห้องก่อน"
  ```

## 4.7 CHECK Constraints (กันค่าผิดประเภท)

| ตาราง | CHECK | ป้องกันอะไร |
|---|---|---|
| users | length(user_id) = 10 AND ตัวเลขเท่านั้น | รหัสต้อง 10 หลัก |
| users | role IN ('STUDENT','TEACHER','STAFF','ADMIN') | บทบาทต้องเป็น 4 ค่านี้เท่านั้น |
| rooms | capacity > 0 | ห้องต้องมีที่นั่ง |
| rooms | room_type IN ('LECTURE','LAB','SEMINAR','MEETING') | ประเภทห้อง 4 แบบ |
| rooms | status IN ('AVAILABLE','RESERVED','MAINTENANCE') | สถานะห้อง 3 แบบ |
| reservations | attendees > 0 | ต้องมีผู้เข้าร่วม |
| reservations | status IN ('PENDING','APPROVED','REJECTED','CANCELLED') | สถานะ 4 แบบ |
| reservations | end_datetime > start_datetime | จบต้องหลังเริ่ม |
