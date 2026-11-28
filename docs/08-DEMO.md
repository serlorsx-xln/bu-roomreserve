# 8. ขั้นตอนสาธิต (Demo Script)

> เอกสารนี้ใช้ซ้อมก่อนนำเสนอ ทำตามทีละขั้น ในแต่ละขั้นมี SQL จริงที่ระบบรันข้างหลัง

## สารบัญ
- [8.0 เตรียมตัวก่อนสาธิต](#80-เตรียมตัวก่อนสาธิต)
- [ขั้นตอนที่ 1: หน้าแรก](#ขั้นตอนที่-1-หน้าแรก-landing-page)
- [ขั้นตอนที่ 2: สมัครใช้งาน](#ขั้นตอนที่-2-สมัครใช้งาน)
- [ขั้นตอนที่ 3: เข้าสู่ระบบ (นักศึกษา)](#ขั้นตอนที่-3-เข้าสู่ระบบ-นักศึกษา)
- [ขั้นตอนที่ 4: ดูห้องว่าง](#ขั้นตอนที่-4-ดูห้องว่าง-availability)
- [ขั้นตอนที่ 5: ดูตารางห้อง](#ขั้นตอนที่-5-ดูตารางห้อง)
- [ขั้นตอนที่ 6: จองห้อง (สำคัญที่สุด)](#ขั้นตอนที่-6-จองห้อง-สำคัญที่สุด)
- [ขั้นตอนที่ 7: ดูการจองของฉัน](#ขั้นตอนที่-7-ดูการจองของฉัน)
- [ขั้นตอนที่ 8-9: เปลี่ยนเป็น ADMIN](#ขั้นตอนที่-8-เปลี่ยนเป็น-admin)
- [ขั้นตอนที่ 10: อนุมัติ](#ขั้นตอนที่-10-อนุมัติใบจอง)
- [ขั้นตอนที่ 11: ปฏิเสธ](#ขั้นตอนที่-11-ปฏิเสธใบจอง)
- [ขั้นตอนที่ 12: ยกเลิก (ADMIN)](#ขั้นตอนที่-12-ยกเลิกใบจอง-admin-ยกเลิกของคนอื่น)
- [ขั้นตอนที่ 13-14: นักศึกษายกเลิก](#ขั้นตอนที่-14-นักศึกษายกเลิกใบจองของตัวเอง)
- [ขั้นตอนที่ 15-17: จัดการอาคาร/ห้อง](#ขั้นตอนที่-15-admin-จัดการอาคาร)
- [ขั้นตอนที่ 18: ทดลองจองห้องปิดปรับปรุง](#ขั้นตอนที่-18-ทดลองจองห้องปิดปรับปรุง)
- [ขั้นตอนที่ 19: ลบห้อง/อาคาร](#ขั้นตอนที่-19-admin-ลบห้องอาคาร)
- [ขั้นตอนที่ 20: ออกจากระบบ](#ขั้นตอนที่-20-ออกจากระบบ)
- [สรุปสิ่งที่สาธิตได้ครบ](#สรุปสิ่งที่สาธิตได้ครบ)

---

## 8.0 เตรียมตัวก่อนสาธิต

1. รัน `npm run db:seed` เพื่อเติมข้อมูลตัวอย่างใหม่ (ล้างของเดิม)
2. เปิดเว็บที่ bangkoku-room.s3rx.net หรือ localhost:3000
3. เตรียมรหัส 2 บัญชี:
   - นักศึกษา: 1650012345 / password123
   - ผู้ดูแลระบบ: 5000000001 / password123
4. เปิด browser 2 แท็บ (หรือ 2 browser) เพื่อสาธิตพร้อมกัน

---

## ขั้นตอนที่ 1: หน้าแรก (Landing Page)

เปิดเว็บ แสดงหน้าแรกของระบบ
- ชี้ให้เห็น: ชื่อระบบ ปุ่มเข้าสู่ระบบ ปุ่มสมัคร

**SQL ที่รัน**: ไม่มี (หน้า static)

---

## ขั้นตอนที่ 2: สมัครใช้งาน

กด "สมัครใช้งาน" กรอกข้อมูล:
- รหัส: ใช้เลขอะไรก็ได้ 10 หลัก เช่น 1670700099
- ชื่อ: ทดสอบ ระบบจอง
- คณะ: เลือกจาก dropdown
- อีเมล: test99@bumail.net
- รหัสผ่าน: password123

**SQL ที่รัน**:
```sql
SELECT * FROM users WHERE user_id = '1670700099'                    -- ตรวจรหัสซ้ำ
SELECT * FROM users WHERE email = 'test99@bumail.net'               -- ตรวจอีเมลซ้ำ
SELECT faculty_id, faculty_name FROM faculties ORDER BY faculty_id  -- ดึงรายชื่อคณะ
INSERT INTO users (...) VALUES (?, ?, ?, ?, ?, 'STUDENT', ?)        -- สร้างบัญชี
```

**พูดว่า**: "ระบบตรวจรหัสซ้ำด้วย SELECT ก่อน INSERT ทุกค่าผ่าน prepared statement กัน SQL Injection รหัสผ่านเก็บเป็น bcrypt hash ไม่เก็บ plaintext"

---

## ขั้นตอนที่ 3: เข้าสู่ระบบ (นักศึกษา)

ออกจากระบบก่อน แล้วเข้าสู่ระบบด้วย:
- รหัส: 1650012345
- รหัสผ่าน: password123

**SQL ที่รัน**:
```sql
SELECT * FROM users WHERE user_id = '1650012345'   -- ค้นผู้ใช้
-- แล้ว bcrypt.compare(password, hash) ตรวจรหัสผ่าน
```

**พูดว่า**: "ระบบค้นผู้ใช้จากรหัส แล้วเปรียบเทียบ hash ไม่ได้เอารหัสผ่านไปเทียบตรง"

---

## ขั้นตอนที่ 4: ดูห้องว่าง (Availability)

เข้าหน้า "ห้องว่าง" เลือกกรองตามอาคาร/ที่นั่ง/อุปกรณ์

**SQL ที่รัน**:
```sql
-- ก่อนอ่านห้อง อัปเดตสถานะให้ตรง (ทุก 1 นาที)
UPDATE rooms SET status = CASE WHEN EXISTS (...) THEN 'RESERVED' ELSE 'AVAILABLE' END
  WHERE status <> 'MAINTENANCE'

-- อ่านห้อง (ตามเงื่อนไขที่เลือก)
SELECT * FROM rooms WHERE building_id = ? AND capacity >= ? ORDER BY ...
```

**พูดว่า**: "ก่อนแสดงห้อง ระบบอัปเดตสถานะด้วย CASE WHEN EXISTS ตรวจว่ามีใบจองที่ยังไม่สิ้นสุดไหม ถ้าไม่มีก็กลับเป็นว่าง WHERE แบบไดนามิกสร้างจากตัวกรองที่เลือก"

---

## ขั้นตอนที่ 5: ดูตารางห้อง

คลิกห้องใดห้องหนึ่ง (เช่น C11-301) เข้าหน้ารายละเอียดห้อง

**SQL ที่รัน**:
```sql
SELECT r.*, b.building_name FROM rooms r JOIN buildings b ON ... WHERE r.room_code = 'C11-301'
SELECT res.* FROM reservations res WHERE room_code = 'C11-301' AND ... ORDER BY ...
```

**พูดว่า**: "ใช้ JOIN เอาชื่ออาคารมาแสดงพร้อมข้อมูลห้อง"

---

## ขั้นตอนที่ 6: จองห้อง (สำคัญที่สุด)

เลือกห้องที่ว่าง กรอก:
- วันที่: พรุ่งนี้
- เวลา: 10:00-12:00
- จำนวนคน: 5
- วัตถุประสงค์: ติวสอบกลุ่มย่อย

กด "จองห้อง"

**SQL ที่รัน**:
```sql
BEGIN IMMEDIATE
  SELECT COUNT(*) AS n FROM reservations
    WHERE room_code = ? AND status IN ('PENDING','APPROVED')
      AND start_datetime < ? AND end_datetime > ?         -- ตรวจจองทับ
  -- n = 0 -> จองได้
  INSERT INTO reservations (...) VALUES (?, ?, ?, ?, 'PENDING', ?, ?)
  UPDATE rooms SET status = CASE WHEN EXISTS (...) THEN 'RESERVED' ELSE 'AVAILABLE' END
    WHERE room_code = ? AND status <> 'MAINTENANCE'
COMMIT
```

**พูดว่า**: "ใช้ BEGIN IMMEDIATE ล็อกฐานข้อมูล ตรวจว่าว่าง + INSERT + อัปเดตสถานะห้อง ในธุรกรรมเดียว ถ้า 2 คนจองพร้อมกัน คนที่สองต้องรอ ป้องกันจองซ้อน"

---

## ขั้นตอนที่ 7: ดูการจองของฉัน

เข้าหน้า "การจองของฉัน" ดูรายการที่เพิ่งจอง

**SQL ที่รัน**:
```sql
SELECT res.*, r.capacity, b.building_name, u.full_name, ...
FROM reservations res
JOIN rooms r ON ... JOIN buildings b ON ... JOIN users u ON ...
WHERE res.reserved_by = '1650012345'
ORDER BY res.start_datetime DESC
```

**พูดว่า**: "JOIN 4 ตารางเพื่อแสดงข้อมูลครบ: ใบจอง + ห้อง + อาคาร + ผู้จอง"

---

## ขั้นตอนที่ 8: เปลี่ยนเป็น ADMIN

เปิดแท็บใหม่ (หรือ browser อื่น) เข้าสู่ระบบด้วย:
- รหัส: 5000000001
- รหัสผ่าน: password123

---

## ขั้นตอนที่ 9: หน้า ADMIN - ดูคำขอรออนุมัติ

เข้าหน้า admin ดูรายการ PENDING

**SQL ที่รัน**:
```sql
SELECT res.*, ... FROM reservations res JOIN ...
WHERE res.status = 'PENDING'
ORDER BY res.created_at ASC
```

---

## ขั้นตอนที่ 10: อนุมัติใบจอง

กด "อนุมัติ" ที่ใบจองที่เพิ่งสร้าง

**SQL ที่รัน**:
```sql
BEGIN IMMEDIATE
  UPDATE reservations SET status = 'APPROVED', approved_by = '5000000001', decided_at = ?
  WHERE reservation_id = ? AND status = 'PENDING' AND end_datetime > ?
COMMIT
```

**พูดว่า**: "WHERE ตรวจ status = 'PENDING' ก่อนแก้ ถ้ามี ADMIN 2 คนกดพร้อมกัน คนแรกแก้ได้ คนที่สอง status เป็น APPROVED แล้ว WHERE ไม่ตรง จะแก้ไม่ได้ กัน race condition"

---

## ขั้นตอนที่ 11: ปฏิเสธใบจอง

กด "ปฏิเสธ" ที่ใบจอง PENDING อีกรายการ

**SQL ที่รัน**:
```sql
UPDATE reservations SET status = 'REJECTED', approved_by = '5000000001', decided_at = ?
WHERE reservation_id = ? AND status = 'PENDING' AND end_datetime > ?
-- หลังปฏิเสธ: อัปเดตสถานะห้อง
UPDATE rooms SET status = CASE WHEN EXISTS (...) THEN 'RESERVED' ELSE 'AVAILABLE' END ...
```

---

## ขั้นตอนที่ 12: ยกเลิกใบจอง (ADMIN ยกเลิกของคนอื่น)

กด "ยกเลิก" ที่ใบจอง APPROVED กรอกเหตุผล

**SQL ที่รัน**:
```sql
BEGIN IMMEDIATE
  UPDATE reservations SET status = 'CANCELLED'
  WHERE reservation_id = ? AND status IN ('PENDING','APPROVED') AND end_datetime > ?
  -- ไม่มี AND reserved_by เพราะ ADMIN ยกเลิกของใครก็ได้
  INSERT INTO cancellations (reason, cancelled_at, reservation_id, cancelled_by)
  VALUES (?, ?, ?, '5000000001')
  UPDATE rooms SET status = CASE WHEN EXISTS (...) ...
COMMIT
```

**พูดว่า**: "ยกเลิกสร้างใบยกเลิกในตาราง cancellations บันทึกว่าใครยกเลิก เมื่อไร เหตุผลอะไร INSERT INTO cancellations อยู่ในธุรกรรมเดียวกับ UPDATE"

---

## ขั้นตอนที่ 13: กลับไปดูฝั่งนักศึกษา

กลับแท็บนักศึกษา (ปริญญา) ดูว่าสถานะเปลี่ยนแล้ว

---

## ขั้นตอนที่ 14: นักศึกษายกเลิกใบจองของตัวเอง

กด "ยกเลิก" ที่ใบจองที่ APPROVED อยู่

**SQL ที่รัน**:
```sql
BEGIN IMMEDIATE
  UPDATE reservations SET status = 'CANCELLED'
  WHERE reservation_id = ? AND status IN ('PENDING','APPROVED')
    AND end_datetime > ? AND reserved_by = '1650012345'   -- เฉพาะของตัวเอง
  INSERT INTO cancellations ... (cancelled_by = '1650012345')
  UPDATE rooms SET status = ...
COMMIT
```

**พูดว่า**: "นักศึกษามี AND reserved_by ในเงื่อนไข ยกเลิกได้เฉพาะของตัวเอง ส่วน ADMIN ไม่มีเงื่อนไขนี้"

---

## ขั้นตอนที่ 15: ADMIN จัดการอาคาร

เข้าหน้า admin -> จัดการห้อง กดเพิ่มอาคาร

**SQL ที่รัน**:
```sql
INSERT INTO buildings (building_name, number_of_floors) VALUES (?, ?)
```

---

## ขั้นตอนที่ 16: ADMIN เพิ่มห้อง

กดเพิ่มห้องในอาคารที่สร้าง

**SQL ที่รัน**:
```sql
INSERT INTO rooms (room_code, capacity, room_type, has_projector, has_whiteboard, status, building_id)
VALUES (?, ?, ?, ?, ?, 'AVAILABLE', ?)
```

---

## ขั้นตอนที่ 17: ADMIN ตั้งห้องปิดปรับปรุง

กดแก้ไขห้อง เปลี่ยนเป็นปิดปรับปรุง

**SQL ที่รัน**:
```sql
UPDATE rooms SET status = 'MAINTENANCE' WHERE room_code = ?
```

**พูดว่า**: "ห้อง MAINTENANCE จองไม่ได้ ต้อง ADMIN เปิดกลับเอง ระบบไม่เปลี่ยนให้อัตโนมัติ"

---

## ขั้นตอนที่ 18: ทดลองจองห้องปิดปรับปรุง

กลับฝั่งนักศึกษา ลองจองห้องที่ปิดปรับปรุง

**ผลลัพธ์**: ไม่สามารถจองได้ แสดง error "ห้องนี้ไม่เปิดให้จองในขณะนี้"

**พูดว่า**: "ตรวจ status !== 'MAINTENANCE' ก่อน INSERT ทำให้จองไม่ได้"

---

## ขั้นตอนที่ 19: ADMIN ลบห้อง/อาคาร

กลับฝั่ง ADMIN ลองลบห้องที่มีประวัติจอง

**SQL ที่รัน**:
```sql
SELECT COUNT(*) AS n FROM reservations WHERE room_code = ?
-- n > 0 -> แสดง error "ห้องนี้มีประวัติการจอง ลบไม่ได้"
```

แล้วลองลบห้องที่ไม่มีประวัติ (ห้องที่เพิ่งสร้าง):
```sql
SELECT COUNT(*) AS n FROM reservations WHERE room_code = ?
-- n = 0 -> ลบได้
DELETE FROM rooms WHERE room_code = ?
```

**พูดว่า**: "ตรวจ FK constraint ก่อนลบ แจ้ง error ภาษาไทย ห้องที่มีประวัติแนะนำตั้งเป็นปิดปรับปรุงแทน"

---

## ขั้นตอนที่ 20: ออกจากระบบ

กด "ออกจากระบบ"

**SQL ที่รัน**: ไม่มี SQL แค่ลบ cookie
```typescript
cookieStore.delete("session_user");
```

---

## สรุปสิ่งที่สาธิตได้ครบ

| หมวด | สาธิตแล้ว |
|---|---|
| SQL SELECT | ค้นผู้ใช้, อ่านห้อง, JOIN อาคาร, JOIN 7 ตาราง, COUNT ตรวจทับ, WHERE ไดนามิก |
| SQL INSERT | ผู้ใช้ใหม่, ใบจอง, ใบยกเลิก, อาคาร, ห้อง |
| SQL UPDATE | อนุมัติ, ปฏิเสธ, ยกเลิก, สถานะห้อง (CASE WHEN EXISTS), แก้ห้อง |
| SQL DELETE | ลบห้อง (ตรวจ FK ก่อน) |
| Transaction | BEGIN IMMEDIATE จอง, ยกเลิก |
| Security | Prepared statement, bcrypt, httpOnly cookie, Zod validation |
| FK | RESTRICT กันลบ, SET NULL |
| CHECK | รหัส 10 หลัก, สถานะ IN (...) |
| INDEX | ใช้ตอนตรวจจองทับ |
| Authorization | ADMIN vs นักศึกษา |
