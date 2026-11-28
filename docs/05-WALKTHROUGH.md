# 5. ไล่ทีละขั้น - Walkthrough (แบบ Hand Trace)

> อ่านเสร็จแล้วต้องตอบได้: "ถ้าผู้ใช้กดปุ่มนี้ ระบบทำอะไรข้างหลังบ้าง SQL อะไรรันบ้าง"
> เอกสารนี้ไล่ตามข้อมูลจริงในฐานข้อมูลตัวอย่าง (seed.mjs)

## สารบัญ
- [5.1 สมัครใช้งาน (Register)](#51-สมัครใช้งาน-register)
- [5.2 เข้าสู่ระบบ (Login)](#52-เข้าสู่ระบบ-login)
- [5.3 จองห้อง (Create Reservation)](#53-จองห้อง-create-reservation---สำคัญที่สุด)
- [5.4 อนุมัติใบจอง (Approve)](#54-อนุมัติใบจอง-approve)
- [5.5 ยกเลิกใบจอง (Cancel)](#55-ยกเลิกใบจอง-cancel)
- [5.6 ปฏิเสธใบจอง (Reject)](#56-ปฏิเสธใบจอง-reject)
- [5.7 ห้องหมดอายุอัตโนมัติ](#57-ห้องหมดอายุอัตโนมัติ)

---

## 5.1 สมัครใช้งาน (Register)

**สถานการณ์**: นักศึกษาใหม่ รหัส 1670700099 ชื่อ "ทดสอบ ระบบจอง" สมัครใช้งาน

### ขั้นตอนที่ 1: ผู้ใช้กรอกฟอร์มแล้วกด "สมัครใช้งาน"

```
POST /api/auth/register
Body: {
  userId: "1670700099",
  fullName: "ทดสอบ ระบบจอง",
  email: "test@bumail.net",
  phone: "089-123-4567",
  password: "password123",
  facultyId: 7
}
```

### ขั้นตอนที่ 2: Zod ตรวจข้อมูล

```
registerSchema.safeParse(body)
- userId: "1670700099" -> ตรง regex ^\d{10}$ -> ผ่าน
- fullName: "ทดสอบ ระบบจอง" -> ยาว 13 ตัว (2-100) -> ผ่าน
- email: "test@bumail.net" -> รูปแบบถูก -> แปลงเป็นตัวพิมพ์เล็ก -> ผ่าน
- password: "password123" -> ยาว 11 ตัว (8-72) -> ผ่าน
- facultyId: 7 -> จำนวนเต็มบวก -> ผ่าน
```

### ขั้นตอนที่ 3: ตรวจข้อมูลซ้ำ (SQL)

```sql
-- ตรวจรหัสซ้ำ
SELECT * FROM users WHERE user_id = '1670700099'
-> ไม่พบ (NULL) -> ผ่าน

-- ตรวจอีเมลซ้ำ
SELECT * FROM users WHERE email = 'test@bumail.net'
-> ไม่พบ (NULL) -> ผ่าน

-- ตรวจคณะมีจริง
SELECT faculty_id, faculty_name FROM faculties ORDER BY faculty_id ASC
-> พบ faculty_id=7 "คณะเทคโนโลยีสารสนเทศและนวัตกรรม" -> ผ่าน
```

### ขั้นตอนที่ 4: Hash รหัสผ่าน + INSERT

```typescript
const hash = await bcrypt.hash("password123", 10);
// ได้ hash เช่น "$2a$10$xK3r..." (ค่าต่างกันทุกครั้งเพราะมี salt)
```

```sql
INSERT INTO users (user_id, full_name, email, phone, password_hash, role, faculty_id)
VALUES ('1670700099', 'ทดสอบ ระบบจอง', 'test@bumail.net', '089-123-4567',
        '$2a$10$xK3r...', COALESCE(NULL, 'STUDENT'), 7)
```

ผลลัพธ์: แถวใหม่ในตาราง users, role = 'STUDENT' (ค่าเริ่มต้น)

### ขั้นตอนที่ 5: สร้าง session

```typescript
cookieStore.set("session_user", "1670700099", {
  httpOnly: true, sameSite: "lax", maxAge: 604800  // 7 วัน
});
```

ผลลัพธ์: browser ได้ cookie "session_user=1670700099" เข้าสู่ระบบอัตโนมัติ

---

## 5.2 เข้าสู่ระบบ (Login)

**สถานการณ์**: ปริญญา (1650012345) เข้าสู่ระบบ

### ขั้นตอนที่ 1: ผู้ใช้กรอกรหัส + รหัสผ่าน

```
POST /api/auth/login
Body: { userId: "1650012345", password: "password123" }
```

### ขั้นตอนที่ 2: ค้นผู้ใช้จากฐานข้อมูล

```sql
SELECT * FROM users WHERE user_id = '1650012345'
```

ผลลัพธ์:
```
user_id       = "1650012345"
full_name     = "ปริญญา ตั้งใจเรียน"
email         = "parinya.t@bumail.net"
password_hash = "$2a$10$..."
role          = "STUDENT"
faculty_id    = 7
```

### ขั้นตอนที่ 3: ตรวจรหัสผ่าน

```typescript
await bcrypt.compare("password123", "$2a$10$...")  // -> true (ตรง)
```

ถ้าไม่ตรง: API ตอบ "รหัสผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" (ไม่บอกว่าผิดอันไหน กัน brute force)

### ขั้นตอนที่ 4: สร้าง session

```typescript
cookieStore.set("session_user", "1650012345", { httpOnly: true, ... });
```

---

## 5.3 จองห้อง (Create Reservation) - สำคัญที่สุด

**สถานการณ์**: ปริญญา (1650012345, STUDENT) จองห้อง C11-701 วันพรุ่งนี้ 10:00-12:00 ติวสอบ 5 คน

### ขั้นตอนที่ 1: ผู้ใช้กรอกฟอร์มจองแล้วกด "จอง"

```
POST /api/reservations
Body: {
  roomCode: "C11-701",
  purpose: "ติวสอบกลุ่มย่อย",
  date: "2026-11-29",
  startTime: "10:00",
  endTime: "12:00",
  attendees: 5
}
```

### ขั้นตอนที่ 2: ตรวจว่าเข้าสู่ระบบแล้ว

```typescript
const user = await getCurrentUser();
// อ่าน cookie "session_user" = "1650012345"
// SELECT * FROM users WHERE user_id = '1650012345'
// -> พบ ปริญญา -> ผ่าน
```

### ขั้นตอนที่ 3: Zod ตรวจข้อมูล

```
reservationSchema.safeParse(body)
- roomCode: "C11-701" -> ผ่าน
- purpose: "ติวสอบกลุ่มย่อย" -> ยาว 15 (3-200) -> ผ่าน
- date: "2026-11-29" -> YYYY-MM-DD มีจริง -> ผ่าน
- startTime: "10:00" -> ต้นชั่วโมง ช่วง 08-19 -> ผ่าน
- endTime: "12:00" -> หลัง startTime ไม่เกิน 20:00 ระยะ 2 ชม. (ไม่เกิน 4) -> ผ่าน
- attendees: 5 -> จำนวนเต็มบวก -> ผ่าน
```

### ขั้นตอนที่ 4: ตรวจห้อง

```sql
SELECT r.*, b.building_name
FROM rooms r JOIN buildings b ON b.building_id = r.building_id
WHERE r.room_code = 'C11-701'
```

ผลลัพธ์:
```
room_code = "C11-701"   capacity = 25   room_type = "SEMINAR"
status = "RESERVED"     building_name = "อาคาร C11 (คณะเทคโนโลยีฯ)"
```

ตรวจ:
- ห้องมีอยู่จริง -> ผ่าน
- status = "RESERVED" ไม่ใช่ "MAINTENANCE" -> จองได้ (ห้องถูกจองช่วงอื่นอยู่ แต่ช่วงใหม่อาจว่าง)
- attendees 5 <= capacity 25 -> ผ่าน

### ขั้นตอนที่ 5: ตรวจช่วงเวลาจองได้

```typescript
isWithinBookingWindow("2026-11-29")  // พรุ่งนี้ ไม่เกิน 14 วัน -> ผ่าน
startAt = new Date("2026-11-29T10:00:00+07:00")  // ยังไม่ถึง -> ผ่าน
```

### ขั้นตอนที่ 6: ธุรกรรมจอง (ส่วนที่สำคัญที่สุด)

```
BEGIN IMMEDIATE   <- ล็อกฐานข้อมูล

  -- ตรวจจองทับ
  SELECT COUNT(*) AS n FROM reservations
  WHERE room_code = 'C11-701'
    AND status IN ('PENDING', 'APPROVED')
    AND start_datetime < '2026-11-29 12:00:00'
    AND end_datetime > '2026-11-29 10:00:00'
```

สมมติว่ามีใบจอง #8 อยู่แล้ว: C11-701 วันพรุ่งนี้ 14:00-17:00 (PENDING)
  - start_datetime = '2026-11-29 14:00:00'
  - ตรวจ: 14:00 < 12:00? ไม่ใช่ -> ไม่ทับ
  - n = 0

```sql
  -- n = 0 -> จองได้
  INSERT INTO reservations
    (purpose, start_datetime, end_datetime, attendees, status, room_code, reserved_by)
  VALUES ('ติวสอบกลุ่มย่อย', '2026-11-29 10:00:00', '2026-11-29 12:00:00',
          5, 'PENDING', 'C11-701', '1650012345')
  -> lastInsertRowid = 51 (เลขใบจองใหม่)

  -- อัปเดตสถานะห้อง
  UPDATE rooms SET status = CASE
    WHEN EXISTS (SELECT 1 FROM reservations ...ที่ยังไม่สิ้นสุด...)
    THEN 'RESERVED' ELSE 'AVAILABLE' END
  WHERE room_code = 'C11-701' AND status <> 'MAINTENANCE'
  -> status ยังคง 'RESERVED' (เพราะมีใบจองค้าง)

COMMIT   <- ปลดล็อก
```

ผลลัพธ์: API ตอบ `{ reservation: { id: 51 } }` สถานะ 201 Created

---

## 5.4 อนุมัติใบจอง (Approve)

**สถานการณ์**: ADMIN สุดารัตน์ (5000000001) อนุมัติใบจอง #51

### ขั้นตอนที่ 1: ADMIN กดปุ่ม "อนุมัติ"

```
PATCH /api/reservations/51
Body: { action: "approve" }
```

### ขั้นตอนที่ 2: ตรวจสิทธิ์

```typescript
const user = await getCurrentUser();
// user.role = "ADMIN" -> ผ่าน
```

### ขั้นตอนที่ 3: อ่านใบจอง

```sql
SELECT res.*, ... FROM reservations res
JOIN rooms r ON ...
WHERE res.reservation_id = 51
```

ผลลัพธ์: status = 'PENDING', end_datetime = '2026-11-29 12:00:00'

### ขั้นตอนที่ 4: ตรวจกฎ

```typescript
canDecide(reservation, "ADMIN", now)
// role === "ADMIN" -> จริง
// status === "PENDING" -> จริง
// endAt > now -> จริง (ยังไม่ถึงเวลาสิ้นสุด)
// -> true ตัดสินได้
```

### ขั้นตอนที่ 5: UPDATE (ภายในธุรกรรม)

```sql
BEGIN IMMEDIATE
  UPDATE reservations
  SET status = 'APPROVED', approved_by = '5000000001',
      decided_at = '2026-11-28 15:30:00'
  WHERE reservation_id = 51
    AND status = 'PENDING'
    AND end_datetime > '2026-11-28 15:30:00'
  -> changes = 1 (สำเร็จ)
COMMIT
```

ผลลัพธ์: ใบจอง #51 เป็น APPROVED บันทึกว่าสุดารัตน์อนุมัติ

---

## 5.5 ยกเลิกใบจอง (Cancel)

**สถานการณ์**: ปริญญา (เจ้าของ) ยกเลิกใบจอง #51 ที่อนุมัติแล้ว

### ขั้นตอนที่ 1: ผู้ใช้กดปุ่ม "ยกเลิก" พร้อมระบุเหตุผล

```
PATCH /api/reservations/51
Body: { action: "cancel", reason: "ย้ายไปห้องอื่นแทน" }
```

### ขั้นตอนที่ 2: ตรวจสิทธิ์

```typescript
reservation.reservedById = "1650012345"  // เจ้าของ
user.id = "1650012345"                   // ตัวเอง
// เจ้าของ -> ยกเลิกของตัวเองได้
```

### ขั้นตอนที่ 3: ตรวจกฎ

```typescript
canCancel(reservation, user, now)
// reservedById === user.id -> จริง
// status = 'APPROVED' อยู่ใน ['PENDING', 'APPROVED'] -> จริง
// endAt > now -> จริง (ยังไม่ถึง)
// -> true ยกเลิกได้
```

### ขั้นตอนที่ 4: ธุรกรรมยกเลิก

```
BEGIN IMMEDIATE

  -- UPDATE ใบจอง
  UPDATE reservations SET status = 'CANCELLED'
  WHERE reservation_id = 51
    AND status IN ('PENDING', 'APPROVED')
    AND end_datetime > '2026-11-28 16:00:00'
    AND reserved_by = '1650012345'
  -> changes = 1 (สำเร็จ)

  -- INSERT ใบยกเลิก
  INSERT INTO cancellations (reason, cancelled_at, reservation_id, cancelled_by)
  VALUES ('ย้ายไปห้องอื่นแทน', '2026-11-28 16:00:00', 51, '1650012345')
  -> cancellation_id = 4

  -- อัปเดตสถานะห้อง
  UPDATE rooms SET status = CASE
    WHEN EXISTS (SELECT 1 FROM reservations ... ที่ยังไม่สิ้นสุด ...)
    THEN 'RESERVED' ELSE 'AVAILABLE' END
  WHERE room_code = 'C11-701' AND status <> 'MAINTENANCE'
  -> ถ้ายังมีใบจองอื่น: RESERVED, ถ้าไม่มี: AVAILABLE

COMMIT
```

ผลลัพธ์: ใบจอง #51 เป็น CANCELLED + มีใบยกเลิก #4 บันทึกว่าปริญญาเป็นผู้ยกเลิก

---

## 5.6 ปฏิเสธใบจอง (Reject)

**ต่างจากยกเลิกอย่างไร**:
- ปฏิเสธ: เฉพาะ ADMIN ทำได้ เฉพาะ PENDING ห้องกลับเป็นว่าง ไม่สร้างใบยกเลิก
- ยกเลิก: เจ้าของหรือ ADMIN ทำได้ PENDING หรือ APPROVED สร้างใบยกเลิก

```sql
UPDATE reservations
SET status = 'REJECTED', approved_by = '5000000001', decided_at = ?
WHERE reservation_id = ? AND status = 'PENDING' AND end_datetime > ?
```

หลังปฏิเสธ: อัปเดตสถานะห้อง (เหมือนยกเลิก)

---

## 5.7 ห้องหมดอายุอัตโนมัติ

**สถานการณ์**: ใบจองห้อง C11-701 วันที่ 26 พ.ย. 13:00-15:00 (PENDING) ไม่มีคนอนุมัติ ถึงวันที่ 28 แล้ว

ไม่มี cron job ลบ แต่ทุกครั้งที่อ่านห้อง:

```typescript
function refreshRoomStatusesIfStale(): void {
  if (Date.now() - lastRefresh > 60_000) refreshRoomStatuses();
}
```

ทุก 1 นาทีเรียก:
```sql
UPDATE rooms SET status = CASE
  WHEN EXISTS (
    SELECT 1 FROM reservations res
    WHERE res.room_code = rooms.room_code
      AND res.status IN ('PENDING', 'APPROVED')
      AND res.end_datetime > '2026-11-28 15:30:00'   -- เวลาปัจจุบัน
  ) THEN 'RESERVED' ELSE 'AVAILABLE' END
WHERE status <> 'MAINTENANCE'
```

ใบจองที่ end_datetime = '2026-11-26 15:00:00' ซึ่ง < เวลาปัจจุบัน จะไม่ถูกนับ
ถ้าไม่มีใบจองอื่น ห้องกลับเป็น AVAILABLE อัตโนมัติ

ส่วนใบจองยังเป็น PENDING อยู่ แต่หน้าเว็บแสดงเป็น "หมดอายุ" (EXPIRED):
```typescript
function displayStatus(reservation, now) {
  return reservation.status === "PENDING" && reservation.endAt <= now
    ? "EXPIRED" : reservation.status;
}
```
