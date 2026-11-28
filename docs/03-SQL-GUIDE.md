# 3. คู่มือ SQL ทุกคำสั่งในระบบ (SQL Guide)

> อ่านเสร็จแล้วต้องตอบได้: "SQL แต่ละคำสั่งทำอะไร แต่ละบรรทัดหมายความว่าอะไร"
> SQL ทุกคำสั่งในระบบอยู่ในไฟล์เดียว: `src/lib/db.ts`

## สารบัญ
- [3.0 หลักการสำคัญก่อนอ่าน SQL](#30-หลักการสำคัญก่อนอ่าน-sql)
- [3.1 CONNECT - เปิดการเชื่อมต่อ](#31-connect---เปิดการเชื่อมต่อ)
- [3.2 SELECT - อ่านข้อมูล](#32-select---อ่านข้อมูล)
  - [3.2.1 SELECT พื้นฐาน - ค้นหาผู้ใช้](#321-select-พื้นฐาน---ค้นหาผู้ใช้ด้วยรหัส)
  - [3.2.2 SELECT + JOIN - อาคารพร้อมจำนวนห้อง](#322-select--join---อาคารพร้อมจำนวนห้อง)
  - [3.2.3 SELECT + WHERE ไดนามิก - กรองห้อง](#323-select--where-แบบไดนามิก---กรองห้อง)
  - [3.2.4 SELECT + IN - กรองสถานะหลายค่า](#324-select--in---กรองสถานะหลายค่า)
  - [3.2.5 SELECT + JOIN ซับซ้อน - ใบจอง 7 ตาราง](#325-select--join-ซับซ้อน---ใบจองพร้อมรายละเอียดทั้งหมด)
  - [3.2.6 SELECT + COUNT - ตรวจจองทับ](#326-select--count---นับใบจองที่ทับช่วงเวลา)
- [3.3 INSERT - เพิ่มข้อมูล](#33-insert---เพิ่มข้อมูล)
  - [3.3.1 INSERT ผู้ใช้ใหม่](#331-insert-ผู้ใช้ใหม่-สมัครใช้งาน)
  - [3.3.2 INSERT ใบจอง](#332-insert-ใบจอง-ภายในธุรกรรม)
  - [3.3.3 INSERT ใบยกเลิก](#333-insert-ใบยกเลิก)
- [3.4 UPDATE - แก้ไขข้อมูล](#34-update---แก้ไขข้อมูล)
  - [3.4.1 UPDATE อนุมัติ/ปฏิเสธ](#341-update-อนุมัติปฏิเสธใบจอง)
  - [3.4.2 UPDATE ยกเลิก](#342-update-ยกเลิกใบจอง)
  - [3.4.3 UPDATE สถานะห้อง (CASE WHEN EXISTS)](#343-update-สถานะห้อง-คำนวณจากใบจอง)
  - [3.4.4 UPDATE ห้อง (ไดนามิก)](#344-update-ห้อง-แก้เฉพาะฟิลด์ที่ส่งมา)
- [3.5 TRANSACTION - ธุรกรรม](#35-transaction---ธุรกรรม-ทำหลายอย่างพร้อมกัน)
  - [3.5.1 ธุรกรรมจองห้อง](#351-ธุรกรรมจองห้อง-สำคัญที่สุดในระบบ)
  - [3.5.2 ธุรกรรมยกเลิก](#352-ธุรกรรมยกเลิก)
- [3.6 DELETE - ลบข้อมูล](#36-delete---ลบข้อมูล)
- [3.7 สรุป SQL ทั้ง 5 คำสั่ง](#37-สรุป-sql-ทั้ง-5-คำสั่งในระบบ)

---

## 3.0 หลักการสำคัญก่อนอ่าน SQL

1. **Prepared Statement** - ทุกค่าจากผู้ใช้ใส่ผ่าน `?` เสมอ ห้ามต่อ string ตรง กัน SQL Injection
   ```sql
   -- ถูก (ปลอดภัย)
   SELECT * FROM users WHERE user_id = ?
   -- ผิด (โดน SQL Injection ได้)
   SELECT * FROM users WHERE user_id = '" + userId + "'
   ```

2. **เวลาเก็บเป็น TEXT** รูปแบบ ISO 8601 เวลาไทย เช่น "2026-10-01 09:00:00"
   SQLite ไม่มี DATETIME type แต่ TEXT เรียงตามตัวอักษรได้ถูกต้อง

3. **Boolean เก็บเป็น INTEGER 0/1** เพราะ SQLite ไม่มี BOOLEAN

---

## 3.1 CONNECT - เปิดการเชื่อมต่อ

```typescript
const connection = new DatabaseSync(
  process.env.DATABASE_PATH ?? "prisma/dev.db",
  { enableForeignKeyConstraints: true }
);
connection.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
```

**อธิบายทีละบรรทัด**:
- `DatabaseSync(...)` - เปิดไฟล์ฐานข้อมูล SQLite
- `enableForeignKeyConstraints: true` - เปิด FK enforcement (SQLite ปกติปิดอยู่)
- `PRAGMA journal_mode = WAL` - ใช้ Write-Ahead Logging ทำให้อ่านพร้อมกันได้หลายคน
- `PRAGMA busy_timeout = 5000` - ถ้าฐานข้อมูลถูกล็อก รอ 5 วินาทีก่อนจะ error

**ถ้าอาจารย์ถาม**: "ทำไมต้องเปิด Foreign Key" - ตอบว่า: SQLite ปิด FK ไว้เป็นค่าเริ่มต้นเพื่อ backward compatibility ถ้าไม่เปิด จะ INSERT ข้อมูลที่อ้าง FK ไม่มีจริงได้ ทำให้ข้อมูลเสีย

---

## 3.2 SELECT - อ่านข้อมูล

### 3.2.1 SELECT พื้นฐาน - ค้นหาผู้ใช้ด้วยรหัส

```sql
SELECT * FROM users WHERE user_id = ?
```

**ใช้ตอน**: เข้าสู่ระบบ, อ่าน session, ตรวจรหัสซ้ำตอนสมัคร
**ผลลัพธ์**: แถวเดียวของผู้ใช้ที่ตรงกับรหัส 10 หลัก หรือ NULL ถ้าไม่มี
**ตัวอย่าง**: ผู้ใช้กรอกรหัส `1650012345` เข้าสู่ระบบ
  ```
  user_id     = "1650012345"
  full_name   = "ปริญญา ตั้งใจเรียน"
  email       = "parinya.t@bumail.net"
  role        = "STUDENT"
  faculty_id  = 7  (คณะเทคโนโลยีสารสนเทศฯ)
  ```

### 3.2.2 SELECT + JOIN - อาคารพร้อมจำนวนห้อง

```sql
SELECT b.building_id, b.building_name, b.number_of_floors,
       COUNT(r.room_code) AS room_count
FROM buildings b
LEFT JOIN rooms r ON r.building_id = b.building_id
GROUP BY b.building_id
ORDER BY b.building_id ASC
```

**อธิบายทีละบรรทัด**:
- `FROM buildings b` - เริ่มจากตารางอาคาร (ใช้ชื่อย่อ b)
- `LEFT JOIN rooms r ON r.building_id = b.building_id` - เอาห้องมาต่อทางขวา ถ้าอาคารไม่มีห้องก็ยังแสดงอาคาร (LEFT JOIN ได้ NULL แทน)
- `COUNT(r.room_code)` - นับจำนวนห้อง (NULL ไม่นับ ถ้าไม่มีห้องก็ได้ 0)
- `GROUP BY b.building_id` - นับแยกตามอาคาร
- `ORDER BY b.building_id ASC` - เรียงจากน้อยไปมาก

**ใช้ตอน**: หน้า admin จัดการห้อง (แสดงรายชื่ออาคาร)
**ทำไมใช้ LEFT JOIN ไม่ใช่ JOIN** - ถ้าใช้ JOIN (INNER JOIN) อาคารที่ไม่มีห้องจะหายไป ไม่แสดง
**ตัวอย่างผลลัพธ์**:
  ```
  building_id=1  building_name="อาคาร A1 (เรียนรวม A-Zone)"  room_count=8
  building_id=2  building_name="อาคาร A2 (เรียนรวม A-Zone)"  room_count=6
  ...
  ```

### 3.2.3 SELECT + WHERE แบบไดนามิก - กรองห้อง

```sql
SELECT * FROM rooms
WHERE building_id = ?
  AND capacity >= ?
  AND has_projector = ?
ORDER BY building_id ASC, room_code ASC
```

**อธิบาย**: WHERE สร้างตามเงื่อนไขที่ผู้ใช้เลือก ถ้าผู้ใช้ไม่ได้กรอง ก็ไม่มี WHERE
**ใช้ตอน**: หน้าดูห้องว่าง (ผู้ใช้กรองตามอาคาร ที่นั่ง อุปกรณ์)
**ตัวอย่าง**: ผู้ใช้กรอง "อาคาร A1 ที่นั่งขั้นต่ำ 60 มีโปรเจกเตอร์"
  ```
  WHERE building_id = 1 AND capacity >= 60 AND has_projector = 1
  ผลลัพธ์: A1-101 (120 ที่นั่ง), A1-102 (120), A1-201 (90), A1-202 (90),
           A1-301 (60), A1-302 (60), A1-501 (80)
  ```

### 3.2.4 SELECT + IN - กรองสถานะหลายค่า

```sql
SELECT * FROM rooms WHERE status IN (?, ?)
```

**อธิบาย**: IN (...) ตรวจว่าค่าตรงกับค่าใดค่าหนึ่งในรายการ
**ตัวอย่าง**: กรองห้องที่ว่างหรือถูกจอง (ไม่เอาปิดปรับปรุง)
  ```
  WHERE status IN ('AVAILABLE', 'RESERVED')
  ```

### 3.2.5 SELECT + JOIN ซับซ้อน - ใบจองพร้อมรายละเอียดทั้งหมด

```sql
SELECT res.*,
       r.capacity AS room_capacity, r.room_type, b.building_name,
       u.full_name AS reserver_name, u.role AS reserver_role,
       u.email AS reserver_email,
       f.faculty_name AS reserver_faculty,
       a.full_name AS approver_name,
       c.cancellation_id, c.reason AS cancel_reason,
       c.cancelled_at, c.cancelled_by,
       cu.full_name AS canceller_name, cu.role AS canceller_role
FROM reservations res
JOIN rooms r ON r.room_code = res.room_code
JOIN buildings b ON b.building_id = r.building_id
JOIN users u ON u.user_id = res.reserved_by
LEFT JOIN faculties f ON f.faculty_id = u.faculty_id
LEFT JOIN users a ON a.user_id = res.approved_by
LEFT JOIN cancellations c ON c.reservation_id = res.reservation_id
LEFT JOIN users cu ON cu.user_id = c.cancelled_by
```

**อธิบายทีละ JOIN**:
1. `JOIN rooms r` - เอาข้อมูลห้อง (ชื่อ ความจุ ประเภท)
2. `JOIN buildings b` - เอาชื่ออาคาร (ผ่านห้อง)
3. `JOIN users u` - เอาชื่อผู้จอง (reserved_by)
4. `LEFT JOIN faculties f` - เอาชื่อคณะของผู้จอง (NULL ได้)
5. `LEFT JOIN users a` - เอาชื่อผู้อนุมัติ (NULL ได้ เพราะอาจยังไม่มีคนอนุมัติ)
6. `LEFT JOIN cancellations c` - เอาข้อมูลการยกเลิก (NULL ได้ เพราะส่วนใหญ่ไม่ได้ยกเลิก)
7. `LEFT JOIN users cu` - เอาชื่อผู้ยกเลิก (NULL ได้)

**ทำไม JOIN ตาราง users ถึง 3 ครั้ง** - เพราะ users ถูกอ้างใน 3 บทบาท:
  - `u` = ผู้จอง (reserved_by)
  - `a` = ผู้อนุมัติ (approved_by)
  - `cu` = ผู้ยกเลิก (cancelled_by)
  คนเดียวกันอาจมีหลายบทบาท เช่น ADMIN ทั้งอนุมัติและยกเลิกใบจองเดียวกัน

**ใช้ตอน**: หน้ารายละเอียดใบจอง, หน้ารายการใบจองของ admin

### 3.2.6 SELECT + COUNT - นับใบจองที่ทับช่วงเวลา

```sql
SELECT COUNT(*) AS n FROM reservations
WHERE room_code = ?
  AND status IN ('PENDING', 'APPROVED')
  AND start_datetime < ?
  AND end_datetime > ?
```

**อธิบาย**: ตรวจว่ามีใบจองที่ "ทับ" ช่วงเวลาที่ต้องการจองไหม
- `status IN ('PENDING', 'APPROVED')` - นับเฉพาะที่ยังกันเวลาอยู่
- `start_datetime < ? AND end_datetime > ?` - เงื่อนไขทับซ้อน: ใบจองเดิมเริ่มก่อนเวลาจบใหม่ **และ** จบหลังเวลาเริ่มใหม่

**ตัวอย่างทำความเข้าใจ "ทับซ้อน"**:
  ```
  ใบจองเดิม:  09:00 -------- 12:00
  จองใหม่ 1:       10:00 ---- 11:00    ทับ (เดิมเริ่มก่อน 11, เดิมจบหลัง 10)
  จองใหม่ 2:  08:00 ---- 10:00         ทับ (เดิมเริ่มก่อน 10, เดิมจบหลัง 08)
  จองใหม่ 3:            12:00 -- 14:00 ไม่ทับ (เดิมเริ่มก่อน 14 จริง แต่เดิมจบ 12 ไม่หลัง 12)
  จองใหม่ 4:  06:00 -- 09:00           ไม่ทับ (เดิมจบ 12 หลัง 06 จริง แต่เดิมเริ่ม 09 ไม่ก่อน 09)
  ```

**ใช้ตอน**: ทุกครั้งที่กดจองห้อง (อยู่ในธุรกรรม BEGIN IMMEDIATE)

---

## 3.3 INSERT - เพิ่มข้อมูล

### 3.3.1 INSERT ผู้ใช้ใหม่ (สมัครใช้งาน)

```sql
INSERT INTO users (user_id, full_name, email, phone, password_hash, role, faculty_id)
VALUES (?, ?, ?, ?, ?, COALESCE(?, 'STUDENT'), ?)
```

**อธิบาย**:
- ค่าทุกตัวผ่าน `?` กัน SQL Injection
- `COALESCE(?, 'STUDENT')` - ถ้าไม่ระบุ role (NULL) ให้เป็น STUDENT
- password_hash เก็บรหัสผ่านที่ผ่าน bcrypt แล้ว ไม่เก็บ plaintext

**ก่อน INSERT ตรวจอะไรบ้าง** (ทำใน API route):
1. Zod validation - รหัส 10 หลัก, อีเมลถูกรูปแบบ, รหัสผ่าน 8+ ตัว
2. SELECT ตรวจรหัสซ้ำ: `SELECT * FROM users WHERE user_id = ?`
3. SELECT ตรวจอีเมลซ้ำ: `SELECT * FROM users WHERE email = ?`
4. SELECT ตรวจคณะมีจริง: `SELECT faculty_id, faculty_name FROM faculties`

### 3.3.2 INSERT ใบจอง (ภายในธุรกรรม)

```sql
INSERT INTO reservations
  (purpose, start_datetime, end_datetime, attendees, status, room_code, reserved_by)
VALUES (?, ?, ?, ?, 'PENDING', ?, ?)
```

**อธิบาย**:
- status เริ่มต้นเป็น 'PENDING' เสมอ ผู้ใช้ไม่สามารถตั้งเป็นค่าอื่นได้
- คำสั่งนี้อยู่ใน **ธุรกรรม** (ดูหัวข้อ 3.5)

### 3.3.3 INSERT ใบยกเลิก

```sql
INSERT INTO cancellations (reason, cancelled_at, reservation_id, cancelled_by)
VALUES (?, ?, ?, ?)
```

**อธิบาย**: สร้างหลังจาก UPDATE ใบจองเป็น CANCELLED สำเร็จ (อยู่ในธุรกรรมเดียวกัน)

---

## 3.4 UPDATE - แก้ไขข้อมูล

### 3.4.1 UPDATE อนุมัติ/ปฏิเสธใบจอง

```sql
UPDATE reservations
SET status = ?, approved_by = ?, decided_at = ?
WHERE reservation_id = ?
  AND status = 'PENDING'
  AND end_datetime > ?
```

**อธิบายทีละส่วน**:
- `SET status = ?` - เปลี่ยนเป็น 'APPROVED' หรือ 'REJECTED'
- `SET approved_by = ?` - บันทึกว่าใครตัดสิน
- `SET decided_at = ?` - บันทึกเวลาที่ตัดสิน
- `WHERE status = 'PENDING'` - แก้ได้เฉพาะที่รออนุมัติ (กัน 2 คนตัดสินพร้อมกัน)
- `WHERE end_datetime > ?` - ต้องยังไม่ถึงเวลาสิ้นสุด

**ทำไม WHERE ต้องมี status = 'PENDING'** - ถ้า ADMIN 2 คนกดอนุมัติพร้อมกัน คนแรกแก้สำเร็จ status เปลี่ยนเป็น APPROVED คนที่สอง WHERE ไม่ตรง (status ไม่ใช่ PENDING แล้ว) จึงแก้ไม่ได้ (changes = 0) ป้องกันปัญหา race condition

### 3.4.2 UPDATE ยกเลิกใบจอง

```sql
UPDATE reservations SET status = 'CANCELLED'
WHERE reservation_id = ?
  AND status IN ('PENDING', 'APPROVED')
  AND end_datetime > ?
  AND reserved_by = ?
```

**อธิบาย**:
- `status IN ('PENDING', 'APPROVED')` - ยกเลิกได้เฉพาะที่ยังไม่ถูกปฏิเสธหรือยกเลิกไปแล้ว
- `end_datetime > ?` - ต้องยังไม่ถึงเวลาสิ้นสุด
- `AND reserved_by = ?` - เฉพาะเจ้าของ (ADMIN ไม่มีเงื่อนไขนี้ ยกเลิกของใครก็ได้)

### 3.4.3 UPDATE สถานะห้อง (คำนวณจากใบจอง)

```sql
UPDATE rooms SET status = CASE
  WHEN EXISTS (
    SELECT 1 FROM reservations res
    WHERE res.room_code = rooms.room_code
      AND res.status IN ('PENDING', 'APPROVED')
      AND res.end_datetime > ?
  ) THEN 'RESERVED'
  ELSE 'AVAILABLE'
END
WHERE status <> 'MAINTENANCE'
```

**อธิบายทีละส่วน**:
- `CASE WHEN EXISTS (...) THEN 'RESERVED' ELSE 'AVAILABLE' END` - ถ้ามีใบจองที่ยังไม่สิ้นสุด = ถูกจอง, ไม่มี = ว่าง
- `EXISTS (SELECT 1 ...)` - ตรวจว่ามีแถวอย่างน้อย 1 แถวที่ตรง (ใช้ 1 ไม่ใช่ * เพราะไม่สนค่า แค่ตรวจว่ามีหรือไม่)
- `WHERE status <> 'MAINTENANCE'` - ไม่แตะห้องที่ปิดปรับปรุง (ADMIN ตั้งเอง)

**ใช้ตอน**: หลังจอง, หลังยกเลิก, หลังปฏิเสธ และทุก 1 นาทีตอนอ่านห้อง (ใบจองที่เลยเวลาจะทำให้ห้องกลับเป็นว่าง)

### 3.4.4 UPDATE ห้อง (แก้เฉพาะฟิลด์ที่ส่งมา)

```sql
UPDATE rooms SET capacity = ?, room_type = ?, has_projector = ?
WHERE room_code = ?
```

**อธิบาย**: SET สร้างแบบไดนามิก เฉพาะฟิลด์ที่ ADMIN ส่งมาแก้
  ถ้าส่งมาแค่ capacity ก็จะเป็น `SET capacity = ? WHERE room_code = ?`

---

## 3.5 TRANSACTION - ธุรกรรม (ทำหลายอย่างพร้อมกัน)

### 3.5.1 ธุรกรรมจองห้อง (สำคัญที่สุดในระบบ)

```
BEGIN IMMEDIATE
  1. SELECT COUNT(*) ... ตรวจว่ามีใครจองช่วงเวลานี้ไหม
  2. ถ้า count > 0 -> ROLLBACK (จองไม่ได้)
  3. ถ้า count = 0 -> INSERT INTO reservations ...
  4. UPDATE rooms SET status = ... (คำนวณสถานะห้องใหม่)
COMMIT
```

**ทำไมต้องใช้ BEGIN IMMEDIATE**:
- BEGIN ธรรมดา ล็อกตอนเขียน ไม่ล็อกตอนอ่าน
- BEGIN IMMEDIATE ล็อกตั้งแต่เริ่ม ทำให้ธุรกรรมที่สองต้องรอ
- ถ้าไม่ล็อก: คน A อ่าน "ไม่มีใครจอง" -> คน B อ่าน "ไม่มีใครจอง" -> คน A INSERT -> คน B INSERT -> จองซ้อน!
- ถ้าล็อก: คน A เริ่มธุรกรรม -> คน B ต้องรอ -> คน A INSERT + COMMIT -> คน B เริ่ม -> อ่านเห็นใบจองของ A -> จองไม่ได้

**ตัวอย่างเป็นขั้นตอน**:
  ```
  สถานการณ์: ห้อง C11-301 วันพรุ่งนี้ 9:00-12:00 ยังว่าง

  คน A กดจอง:
    BEGIN IMMEDIATE (ล็อกฐานข้อมูล)
    SELECT COUNT(*) ... room_code='C11-301' start<'12:00' end>'9:00' -> n=0 ไม่มีใครจอง
    INSERT INTO reservations ... -> ใบจอง #51
    UPDATE rooms SET status='RESERVED' WHERE room_code='C11-301'
    COMMIT (ปลดล็อก)

  คน B กดจองช่วงเดียวกัน (พร้อมกัน):
    BEGIN IMMEDIATE -> รอ... (busy_timeout 5 วินาที)
    (คน A COMMIT แล้ว)
    SELECT COUNT(*) ... -> n=1 มีคนจองแล้ว!
    ROLLBACK -> คืน null -> API ตอบ "ช่วงเวลานี้มีการจองแล้ว"
  ```

### 3.5.2 ธุรกรรมยกเลิก

```
BEGIN IMMEDIATE
  1. UPDATE reservations SET status = 'CANCELLED' WHERE ...
  2. ถ้า changes = 0 -> ROLLBACK (ยกเลิกไม่ได้)
  3. INSERT INTO cancellations ... (สร้างใบยกเลิก)
  4. UPDATE rooms SET status = ... (คำนวณสถานะห้องใหม่)
COMMIT
```

**ทำไม UPDATE ก่อน INSERT** - UPDATE มี WHERE ที่ตรวจสถานะ ถ้าสถานะเปลี่ยนไปแล้ว (เช่น ถูกยกเลิกโดยคนอื่นแล้ว) changes = 0 ก็ ROLLBACK ไม่ต้อง INSERT ใบยกเลิก

---

## 3.6 DELETE - ลบข้อมูล

### 3.6.1 DELETE ห้อง

```sql
-- ตรวจก่อนว่ามีประวัติจองไหม
SELECT COUNT(*) AS n FROM reservations WHERE room_code = ?
-- ถ้า n > 0 -> ลบไม่ได้ (แนะนำเปลี่ยนเป็นปิดปรับปรุงแทน)
-- ถ้า n = 0 -> ลบได้
DELETE FROM rooms WHERE room_code = ?
```

**ทำไมตรวจก่อนลบ** - FK rule `ON DELETE RESTRICT` จะปฏิเสธอยู่แล้ว แต่ error message จะเป็นภาษาอังกฤษของ SQLite อ่านไม่เข้าใจ ตรวจก่อนเพื่อแจ้งข้อความภาษาไทยที่เข้าใจง่าย

### 3.6.2 DELETE อาคาร

```sql
SELECT COUNT(*) AS n FROM rooms WHERE building_id = ?
-- ถ้า n > 0 -> ลบไม่ได้ (ต้องลบห้องก่อน)
DELETE FROM buildings WHERE building_id = ?
```

---

## 3.7 สรุป SQL ทั้ง 5 คำสั่งในระบบ

| คำสั่ง | จำนวนที่ใช้ | ตัวอย่าง |
|---|---|---|
| SELECT | 10+ แบบ | ค้นผู้ใช้, อ่านห้อง, อ่านใบจอง, นับใบจอง, JOIN 7 ตาราง |
| INSERT | 5 แบบ | ผู้ใช้, อาคาร, ห้อง, ใบจอง, ใบยกเลิก |
| UPDATE | 4 แบบ | อนุมัติ/ปฏิเสธ, ยกเลิก, สถานะห้อง, แก้ห้อง/อาคาร |
| DELETE | 2 แบบ | ลบห้อง, ลบอาคาร |
| CONNECT | 1 แบบ | เปิดฐานข้อมูล + PRAGMA |

**คุณลักษณะ SQL ที่ใช้**:
- JOIN (INNER JOIN) - เอาข้อมูลจาก 2 ตารางที่มีความสัมพันธ์
- LEFT JOIN - เหมือน JOIN แต่ถ้าไม่มีข้อมูลทางขวาก็ยังแสดง (ได้ NULL)
- GROUP BY + COUNT - นับจำนวนแยกตามกลุ่ม
- CASE WHEN - เงื่อนไข if-else ใน SQL
- EXISTS - ตรวจว่ามีข้อมูลอย่างน้อย 1 แถวไหม
- COALESCE - ใช้ค่าแรกที่ไม่ใช่ NULL
- IN (...) - ตรวจว่าค่าตรงกับค่าใดค่าหนึ่ง
- CHECK constraint - บังคับค่าที่ถูกต้อง
- Prepared statement (?) - กัน SQL Injection
- Transaction (BEGIN IMMEDIATE) - ทำหลายคำสั่งให้สำเร็จหรือล้มเหลวพร้อมกัน
