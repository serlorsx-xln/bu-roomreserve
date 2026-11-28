# 2. ฐานข้อมูล (Database Design)

> อ่านเสร็จแล้วต้องตอบได้: "มีกี่ตาราง แต่ละตารางเก็บอะไร PK/FK คืออะไร ทำไมออกแบบแบบนี้"

## สารบัญ
- [2.1 ภาพรวม 6 ตาราง](#21-ภาพรวม-6-ตาราง)
- [2.2 แผนภาพความสัมพันธ์ (ER Diagram)](#22-แผนภาพความสัมพันธ์-er-diagram-แบบข้อความ)
- [2.3 รายละเอียดแต่ละตาราง](#23-รายละเอียดแต่ละตาราง)
  - [ตาราง 1: faculties](#ตาราง-1-faculties-คณะ)
  - [ตาราง 2: users](#ตาราง-2-users-ผู้ใช้งาน)
  - [ตาราง 3: buildings](#ตาราง-3-buildings-อาคาร)
  - [ตาราง 4: rooms](#ตาราง-4-rooms-ห้องเรียน)
  - [ตาราง 5: reservations](#ตาราง-5-reservations-ใบจอง---ตารางหลักของระบบ)
  - [ตาราง 6: cancellations](#ตาราง-6-cancellations-ใบยกเลิก)
- [2.4 INDEX (ดัชนี)](#24-index-ดัชนี)
- [2.5 Normalization (3NF)](#25-normalization-การทำให้เป็นบรรทัดฐาน)
- [2.6 Foreign Key Rules (ON DELETE)](#26-foreign-key-rules-กฎ-on-delete)

---

## 2.1 ภาพรวม 6 ตาราง

ระบบมี **6 ตาราง** เก็บในฐานข้อมูล SQLite:

```
faculties        คณะ (13 คณะของ ม.กรุงเทพ)
users            ผู้ใช้งาน (นักศึกษา/อาจารย์/เจ้าหน้าที่/ผู้ดูแลระบบ)
buildings        อาคาร (8 อาคารในวิทยาเขตรังสิต)
rooms            ห้องเรียน (42 ห้อง)
reservations     ใบจอง (คำขอจองห้อง)
cancellations    ใบยกเลิก (บันทึกการยกเลิกใบจอง)
```

## 2.2 แผนภาพความสัมพันธ์ (ER Diagram แบบข้อความ)

```
faculties 1 ---< users          ผู้ใช้สังกัดคณะ (NULL ได้)
buildings 1 ---< rooms          อาคารมีหลายห้อง
rooms     1 ---< reservations   ห้องถูกจองหลายครั้ง
users     1 ---< reservations   ผู้ใช้จองหลายครั้ง (reserved_by)
users     1 ---o reservations   ผู้ดูแลอนุมัติ (approved_by, NULL ได้)
reservations 1 ---o cancellations  ใบจองมีใบยกเลิกได้ 1 ใบ (UNIQUE)
users     1 ---< cancellations  ผู้ยกเลิก (cancelled_by)
```

สัญลักษณ์: `1 ---<` = one-to-many, `1 ---o` = one-to-zero-or-one

## 2.3 รายละเอียดแต่ละตาราง

### ตาราง 1: faculties (คณะ)

| คอลัมน์ | ชนิด | เงื่อนไข | ความหมาย |
|---|---|---|---|
| faculty_id | INTEGER | **PK**, AUTOINCREMENT | รหัสคณะ |
| faculty_name | TEXT | NOT NULL, UNIQUE | ชื่อคณะ |

ตัวอย่างข้อมูล: (1, 'คณะบริหารธุรกิจ'), (7, 'คณะเทคโนโลยีสารสนเทศและนวัตกรรม')

**ทำไมแยกเป็นตาราง** - ถ้าเก็บชื่อคณะไว้ในตาราง users โดยตรง ถ้าคณะเปลี่ยนชื่อต้องแก้ทุกแถว (Update Anomaly) การแยกเป็นตารางทำให้แก้ที่เดียว ตรงกับหลัก Normalization (3NF)

### ตาราง 2: users (ผู้ใช้งาน)

| คอลัมน์ | ชนิด | เงื่อนไข | ความหมาย |
|---|---|---|---|
| user_id | TEXT | **PK**, CHECK(length=10 AND ตัวเลขเท่านั้น) | รหัสนักศึกษา/บุคลากร 10 หลัก |
| full_name | TEXT | NOT NULL | ชื่อ-นามสกุล |
| email | TEXT | NOT NULL, UNIQUE | อีเมล (เก็บตัวพิมพ์เล็กเสมอ) |
| phone | TEXT | NULL ได้ | เบอร์โทรศัพท์ |
| password_hash | TEXT | NOT NULL | รหัสผ่านที่ผ่าน bcrypt แล้ว |
| role | TEXT | NOT NULL, DEFAULT 'STUDENT', CHECK(IN 4 ค่า) | บทบาท: STUDENT/TEACHER/STAFF/ADMIN |
| created_at | TEXT | NOT NULL, DEFAULT เวลาไทย | วันเวลาที่สมัคร |
| faculty_id | INTEGER | **FK** -> faculties, NULL ได้ | คณะที่สังกัด |

**จุดสำคัญ**:
- PK เป็น TEXT ไม่ใช่ INTEGER เพราะรหัสนักศึกษาขึ้นต้นด้วย 0 ได้ (เช่น 0912345678) ถ้าเป็น INTEGER จะหาย
- CHECK constraint บังคับรหัสต้องเป็นตัวเลข 10 หลักเท่านั้น: `CHECK (length(user_id) = 10 AND user_id NOT GLOB '*[^0-9]*')`
- faculty_id เป็น NULL ได้ เพราะเจ้าหน้าที่ส่วนกลางอาจไม่สังกัดคณะ
- FK rule: `ON DELETE RESTRICT` - ลบคณะไม่ได้ถ้ายังมีผู้ใช้สังกัดอยู่

### ตาราง 3: buildings (อาคาร)

| คอลัมน์ | ชนิด | เงื่อนไข | ความหมาย |
|---|---|---|---|
| building_id | INTEGER | **PK**, AUTOINCREMENT | รหัสอาคาร |
| building_name | TEXT | NOT NULL | ชื่ออาคาร |
| number_of_floors | INTEGER | NOT NULL, DEFAULT 1 | จำนวนชั้น |

ตัวอย่าง: (1, 'อาคาร A1 (เรียนรวม A-Zone)', 9)

### ตาราง 4: rooms (ห้องเรียน)

| คอลัมน์ | ชนิด | เงื่อนไข | ความหมาย |
|---|---|---|---|
| room_code | TEXT | **PK** | รหัสห้อง เช่น "A1-101" |
| capacity | INTEGER | NOT NULL, CHECK(> 0) | จำนวนที่นั่ง |
| room_type | TEXT | NOT NULL, DEFAULT 'LECTURE', CHECK(IN 4 ค่า) | ประเภท: LECTURE/LAB/SEMINAR/MEETING |
| has_projector | INTEGER | NOT NULL, DEFAULT 0 | มีโปรเจกเตอร์ไหม (0=ไม่มี, 1=มี) |
| has_whiteboard | INTEGER | NOT NULL, DEFAULT 1 | มีไวท์บอร์ดไหม |
| status | TEXT | NOT NULL, DEFAULT 'AVAILABLE', CHECK(IN 3 ค่า) | สถานะ: AVAILABLE/RESERVED/MAINTENANCE |
| building_id | INTEGER | **FK** -> buildings, NOT NULL | อาคารที่ห้องอยู่ |

**จุดสำคัญ**:
- PK เป็น TEXT (room_code) ไม่ใช่ AUTOINCREMENT เพราะรหัสห้องเป็น "A1-101" ไม่ใช่ตัวเลข
- status มี 3 ค่า: AVAILABLE (ว่าง), RESERVED (ถูกจอง), MAINTENANCE (ปิดปรับปรุง)
- AVAILABLE/RESERVED ระบบคำนวณเองจากใบจอง, MAINTENANCE ผู้ดูแลตั้งเอง
- has_projector/has_whiteboard ใช้ INTEGER 0/1 เพราะ SQLite ไม่มี BOOLEAN
- FK rule: `ON DELETE RESTRICT` - ลบอาคารไม่ได้ถ้ายังมีห้อง

### ตาราง 5: reservations (ใบจอง) - ตารางหลักของระบบ

| คอลัมน์ | ชนิด | เงื่อนไข | ความหมาย |
|---|---|---|---|
| reservation_id | INTEGER | **PK**, AUTOINCREMENT | เลขที่ใบจอง |
| purpose | TEXT | NOT NULL | วัตถุประสงค์ |
| start_datetime | TEXT | NOT NULL | เวลาเริ่มใช้ห้อง (ISO 8601 เวลาไทย) |
| end_datetime | TEXT | NOT NULL | เวลาสิ้นสุด |
| attendees | INTEGER | NOT NULL, CHECK(> 0) | จำนวนผู้เข้าร่วม |
| status | TEXT | NOT NULL, DEFAULT 'PENDING', CHECK(IN 4 ค่า) | สถานะ: PENDING/APPROVED/REJECTED/CANCELLED |
| created_at | TEXT | NOT NULL, DEFAULT เวลาไทย | วันเวลาที่ส่งคำขอ |
| decided_at | TEXT | NULL ได้ | วันเวลาที่อนุมัติ/ปฏิเสธ |
| room_code | TEXT | **FK** -> rooms, NOT NULL | ห้องที่จอง |
| reserved_by | TEXT | **FK** -> users, NOT NULL | ผู้จอง |
| approved_by | TEXT | **FK** -> users, NULL ได้ | ผู้อนุมัติ/ปฏิเสธ |

**จุดสำคัญ**:
- FK มี 3 ตัว: room_code, reserved_by, approved_by
- approved_by เป็น NULL ได้ เพราะตอนส่งคำขอยังไม่มีคนอนุมัติ
- CHECK: `end_datetime > start_datetime` - เวลาจบต้องหลังเวลาเริ่ม
- เวลาเก็บเป็น TEXT รูปแบบ "2026-10-01 09:00:00" เวลาไทย เพราะ SQLite ไม่มี DATETIME type แต่ TEXT เรียงได้ถูกตามตัวอักษร
- FK rule ของ room_code: `ON DELETE RESTRICT` - ลบห้องไม่ได้ถ้ามีประวัติจอง
- FK rule ของ reserved_by: `ON DELETE RESTRICT` - ลบผู้ใช้ไม่ได้ถ้ามีประวัติจอง
- FK rule ของ approved_by: `ON DELETE SET NULL` - ลบผู้ดูแลได้ แค่ตั้งเป็น NULL

**สถานะใบจอง 4 ค่า**:
```
PENDING    -> APPROVED (ผู้ดูแลอนุมัติ)
PENDING    -> REJECTED (ผู้ดูแลปฏิเสธ)
PENDING    -> CANCELLED (เจ้าของหรือผู้ดูแลยกเลิก)
APPROVED   -> CANCELLED (เจ้าของหรือผู้ดูแลยกเลิก)
```
สถานะที่ "กันช่วงเวลา" (ห้ามจองทับ): PENDING และ APPROVED เท่านั้น
REJECTED และ CANCELLED ไม่กันเวลา คนอื่นจองช่วงนั้นได้

### ตาราง 6: cancellations (ใบยกเลิก)

| คอลัมน์ | ชนิด | เงื่อนไข | ความหมาย |
|---|---|---|---|
| cancellation_id | INTEGER | **PK**, AUTOINCREMENT | เลขที่ใบยกเลิก |
| reason | TEXT | NULL ได้ | เหตุผลที่ยกเลิก |
| cancelled_at | TEXT | NOT NULL, DEFAULT เวลาไทย | วันเวลาที่ยกเลิก |
| reservation_id | INTEGER | **FK** -> reservations, NOT NULL, **UNIQUE** | ใบจองที่ถูกยกเลิก |
| cancelled_by | TEXT | **FK** -> users, NOT NULL | ผู้ยกเลิก |

**จุดสำคัญ**:
- reservation_id เป็น UNIQUE - ใบจอง 1 ใบยกเลิกได้ครั้งเดียว (ความสัมพันธ์ 1:1)
- cancelled_by อาจไม่ใช่เจ้าของใบจอง เพราะ ADMIN ยกเลิกของคนอื่นได้
- ทำไมแยกเป็นตาราง ไม่เก็บในตาราง reservations - เพราะข้อมูลการยกเลิก (เหตุผล ผู้ยกเลิก เวลา) มีเฉพาะใบจองที่ถูกยกเลิก ถ้ารวมอยู่ในตาราง reservations คอลัมน์เหล่านี้จะเป็น NULL สำหรับใบจองปกติ ซึ่งผิดหลัก Normalization

## 2.4 INDEX (ดัชนี)

```sql
CREATE INDEX idx_reservations_room_time
  ON reservations (room_code, start_datetime, end_datetime);

CREATE INDEX idx_reservations_reserved_by
  ON reservations (reserved_by, start_datetime);
```

**idx_reservations_room_time** - ใช้ตอนตรวจการจองทับช่วงเวลา (ทุกครั้งที่กดจอง)
  เมื่อระบบต้องตรวจว่า "ห้อง A1-101 ช่วง 9:00-12:00 มีใครจองอยู่ไหม" INDEX นี้ทำให้ค้นเร็ว ไม่ต้องอ่านทุกแถว

**idx_reservations_reserved_by** - ใช้หน้า "การจองของฉัน" (ค้นการจองของผู้ใช้คนเดียว)

ถ้าอาจารย์ถามว่า "ทำไมสร้าง INDEX" - ตอบว่า: ตาราง reservations มีข้อมูลเยอะที่สุด INDEX ช่วยให้ค้นเร็วขึ้น เหมือนสารบัญหนังสือ ไม่ต้องอ่านทุกหน้า

## 2.5 Normalization (การทำให้เป็นบรรทัดฐาน)

ทุกตารางอยู่ใน **Third Normal Form (3NF)**:

**1NF (First Normal Form)**: ทุกคอลัมน์เก็บค่าเดียว ไม่มีคอลัมน์ซ้ำ
- ตัวอย่าง: ห้อง A1-101 มีทั้ง projector และ whiteboard เก็บแยก 2 คอลัมน์ ไม่ได้เก็บเป็น "projector,whiteboard" ในคอลัมน์เดียว

**2NF (Second Normal Form)**: ทุกคอลัมน์ที่ไม่ใช่ key ขึ้นกับ PK ทั้งหมด ไม่ใช่แค่บางส่วน
- ไม่มีปัญหานี้ เพราะทุกตารางมี PK เดียว (single-column PK) จึงผ่าน 2NF โดยอัตโนมัติ

**3NF (Third Normal Form)**: ไม่มี transitive dependency (คอลัมน์ A ขึ้นกับ B ที่ขึ้นกับ PK)
- ตัวอย่าง: ตาราง users ไม่ได้เก็บ faculty_name โดยตรง เก็บแค่ faculty_id แล้ว JOIN ไปดูชื่อ
- ถ้าเก็บ faculty_name ไว้ในตาราง users จะเป็น transitive dependency:
  user_id -> faculty_id -> faculty_name
  แก้โดยแยก faculty_name ไปอยู่ตาราง faculties

**ตัวอย่างอธิบาย 3NF กับอาจารย์**:
"ตาราง users เก็บ faculty_id เป็น FK ไม่ได้เก็บชื่อคณะโดยตรง เพราะถ้าคณะเปลี่ยนชื่อ เราแก้ที่ตาราง faculties แค่แถวเดียว ไม่ต้องแก้ทุกแถวใน users ตรงกับหลัก 3NF ที่ไม่มี transitive dependency"

## 2.6 Foreign Key Rules (กฎ ON DELETE)

| FK | กฎ | ทำไม |
|---|---|---|
| users.faculty_id -> faculties | RESTRICT | ลบคณะไม่ได้ถ้ามีคนสังกัด |
| rooms.building_id -> buildings | RESTRICT | ลบอาคารไม่ได้ถ้ามีห้อง |
| reservations.room_code -> rooms | RESTRICT | ลบห้องไม่ได้ถ้ามีประวัติจอง |
| reservations.reserved_by -> users | RESTRICT | ลบผู้ใช้ไม่ได้ถ้ามีประวัติจอง |
| reservations.approved_by -> users | SET NULL | ลบผู้ดูแลได้ แค่ตั้งเป็น NULL |
| cancellations.reservation_id -> reservations | RESTRICT | ลบใบจองไม่ได้ถ้ามีใบยกเลิก |
| cancellations.cancelled_by -> users | RESTRICT | ลบผู้ใช้ไม่ได้ถ้าเป็นผู้ยกเลิก |

**ทำไม approved_by ใช้ SET NULL แต่ reserved_by ใช้ RESTRICT**
- reserved_by เป็นข้อมูลสำคัญ ต้องรู้เสมอว่าใครจอง
- approved_by เป็นข้อมูลเสริม ถ้าผู้ดูแลคนนั้นถูกลบ ใบจองยังอยู่ แค่ไม่รู้ว่าใครอนุมัติ

**หมายเหตุ SQLite**: Foreign Key Enforcement ปกติปิดอยู่ ต้องเปิดด้วย `enableForeignKeyConstraints: true` ตอนเปิดฐานข้อมูล (อยู่ใน db.ts บรรทัด 51-53)
