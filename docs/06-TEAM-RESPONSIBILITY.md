# 6. งานแต่ละคนและแนวทางตอบอาจารย์ (Team Responsibility)

> อ่านเสร็จแล้วต้องตอบได้: "ตัวเองรับผิดชอบอะไร ทำงานร่วมกันยังไง"
> เอกสารนี้ช่วยให้แต่ละคนเตรียมตอบอาจารย์ได้ตรงจุด

## สารบัญ
- [6.1 แบ่งงานตามโครงสร้างโปรเจกต์](#61-แบ่งงานตามโครงสร้างโปรเจกต์)
- [6.2 แนวทางตอบอาจารย์](#62-แนวทางตอบอาจารย์---แต่ละคนควรเตรียมตอบอะไร)
  - [ถ้าถูกถามเรื่อง "ฐานข้อมูล"](#ถ้าถูกถามเรื่อง-ฐานข้อมูล)
  - [ถ้าถูกถามเรื่อง "SQL"](#ถ้าถูกถามเรื่อง-sql)
  - [ถ้าถูกถามเรื่อง "ระบบ / เว็บ"](#ถ้าถูกถามเรื่อง-ระบบ--เว็บ)
- [6.3 ถ้าอาจารย์ชี้ที่โค้ด - บรรทัดสำคัญใน db.ts](#63-ถ้าอาจารย์ชี้ที่โค้ดแล้วถามว่า-บรรทัดนี้ทำอะไร)
- [6.4 คำพูดสำคัญที่ไม่ควรพูด](#64-คำพูดสำคัญที่ไม่ควรพูด)

---

## 6.1 แบ่งงานตามโครงสร้างโปรเจกต์

โปรเจกต์นี้ทำงานร่วมกัน ไม่มีใครทำคนเดียว แต่ละคนรับผิดชอบส่วนที่ตัวเองเข้าใจดีที่สุด

### ส่วนฐานข้อมูล (Database)
- ออกแบบ ER Diagram 6 ตาราง
- เขียน schema.sql (CREATE TABLE, CHECK, FK, INDEX)
- เขียน SQL ใน db.ts (SELECT, INSERT, UPDATE, DELETE)
- เขียน seed.mjs (ข้อมูลตัวอย่าง)
- ตรวจ Normalization (3NF)

### ส่วน Backend (API)
- เขียน API routes (login, register, reservations, admin/rooms)
- เขียน validation (Zod schema)
- เขียนกฎธุรกิจ (reservation-rules.ts)
- ตรวจสิทธิ์ (auth.ts)
- จัดการ Transaction (BEGIN IMMEDIATE)

### ส่วน Frontend (UI)
- สร้างหน้าเว็บ (availability, rooms, my-reservations, admin)
- เชื่อม API กับหน้าเว็บ
- จัด layout ตาราง ฟอร์ม ปุ่ม
- UX ต่าง ๆ (loading state, error message, responsive)

## 6.2 แนวทางตอบอาจารย์ - แต่ละคนควรเตรียมตอบอะไร

### ถ้าถูกถามเรื่อง "ฐานข้อมูล"

**คำถาม: "มีกี่ตาราง อะไรบ้าง"**
ตอบ: 6 ตาราง - faculties (คณะ), users (ผู้ใช้), buildings (อาคาร), rooms (ห้อง), reservations (ใบจอง), cancellations (ใบยกเลิก)

**คำถาม: "PK ของแต่ละตารางคืออะไร"**
ตอบ:
- faculties: faculty_id (INTEGER AUTOINCREMENT)
- users: user_id (TEXT 10 หลัก - เป็น TEXT เพราะรหัสขึ้นต้นด้วย 0 ได้)
- buildings: building_id (INTEGER AUTOINCREMENT)
- rooms: room_code (TEXT เช่น "A1-101" - เป็น TEXT เพราะไม่ใช่ตัวเลข)
- reservations: reservation_id (INTEGER AUTOINCREMENT)
- cancellations: cancellation_id (INTEGER AUTOINCREMENT)

**คำถาม: "FK มีอะไรบ้าง"**
ตอบ: 7 FK -
  users.faculty_id -> faculties (RESTRICT)
  rooms.building_id -> buildings (RESTRICT)
  reservations.room_code -> rooms (RESTRICT)
  reservations.reserved_by -> users (RESTRICT)
  reservations.approved_by -> users (SET NULL)
  cancellations.reservation_id -> reservations (RESTRICT)
  cancellations.cancelled_by -> users (RESTRICT)

**คำถาม: "Normalization ถึงระดับไหน"**
ตอบ: 3NF ทุกตาราง ตัวอย่าง - ตาราง users ไม่ได้เก็บชื่อคณะ เก็บแค่ faculty_id แล้ว JOIN เพราะถ้าเก็บชื่อคณะจะเป็น transitive dependency (user_id -> faculty_id -> faculty_name)

### ถ้าถูกถามเรื่อง "SQL"

**คำถาม: "ระบบมี SQL อะไรบ้าง"**
ตอบ: ครบ 5 คำสั่ง - SELECT (อ่านห้อง อ่านใบจอง ค้นผู้ใช้ นับจำนวน), INSERT (สมัคร จอง ยกเลิก เพิ่มห้อง/อาคาร), UPDATE (อนุมัติ ปฏิเสธ ยกเลิก สถานะห้อง แก้ห้อง), DELETE (ลบห้อง ลบอาคาร), CONNECT (เปิดฐานข้อมูล + PRAGMA)

**คำถาม: "JOIN ใช้ตรงไหน"**
ตอบ: ใช้ทุกครั้งที่แสดงใบจอง เพราะต้อง JOIN ถึง 7 ตาราง - reservations JOIN rooms JOIN buildings JOIN users (ผู้จอง) LEFT JOIN faculties LEFT JOIN users (ผู้อนุมัติ) LEFT JOIN cancellations LEFT JOIN users (ผู้ยกเลิก)

**คำถาม: "LEFT JOIN ต่างจาก JOIN ยังไง"**
ตอบ: JOIN เอาเฉพาะแถวที่มีคู่ตรงกันทั้ง 2 ฝั่ง LEFT JOIN เอาทุกแถวฝั่งซ้าย ถ้าฝั่งขวาไม่มีคู่ก็ได้ NULL ระบบใช้ LEFT JOIN กับ approved_by เพราะใบจองที่ยังไม่อนุมัติ approved_by เป็น NULL ถ้าใช้ JOIN ใบจองเหล่านี้จะหายไป

**คำถาม: "Transaction ใช้ตรงไหน ทำไมต้องใช้"**
ตอบ: ใช้ตอนจองห้องและยกเลิก เพราะต้องทำหลายคำสั่งให้สำเร็จหรือล้มเหลวพร้อมกัน ตอนจอง = ตรวจว่าว่าง + INSERT + อัปเดตสถานะห้อง ถ้าไม่ใช้ Transaction สองคนจองพร้อมกันจะจองซ้อนได้

**คำถาม: "กัน SQL Injection ยังไง"**
ตอบ: ใช้ prepared statement ทุกค่าจากผู้ใช้ผ่าน ? ไม่มี string concatenation ในระบบ

### ถ้าถูกถามเรื่อง "ระบบ / เว็บ"

**คำถาม: "ระบบทำงานยังไง"**
ตอบ: ผู้ใช้กดปุ่มในเว็บ -> เว็บส่ง request ไป API (เช่น POST /api/reservations) -> API ตรวจสิทธิ์ ตรวจข้อมูลด้วย Zod -> เรียกฟังก์ชันใน db.ts ที่มี SQL จริง -> คืนผลลัพธ์เป็น JSON

**คำถาม: "เก็บรหัสผ่านยังไง"**
ตอบ: ไม่เก็บ plaintext ใช้ bcrypt hash ด้วย 10 rounds มี salt อัตโนมัติ รหัสเดียวกัน hash ออกมาไม่เหมือนกัน แม้ฐานข้อมูลรั่วก็ไม่เห็นรหัสผ่านจริง

**คำถาม: "Session ทำงานยังไง"**
ตอบ: เก็บรหัสผู้ใช้ 10 หลักใน cookie ชื่อ session_user ตั้ง httpOnly=true กัน XSS อ่านจาก JavaScript ไม่ได้ ทุก request ระบบอ่าน cookie -> SELECT ผู้ใช้จากฐานข้อมูล -> รู้ว่าเป็นใคร บทบาทอะไร

**คำถาม: "ทำไมใช้ SQLite ไม่ใช้ MySQL"**
ตอบ: วิชานี้เน้น SQL ไม่เน้น infrastructure SQLite ไม่ต้องติดตั้ง server แยก SQL syntax เหมือนกัน 95% กับ MySQL/PostgreSQL แต่ SQL ทุกคำสั่งเขียนเอง ไม่ใช้ ORM

## 6.3 ถ้าอาจารย์ชี้ที่โค้ดแล้วถามว่า "บรรทัดนี้ทำอะไร"

**เตรียมตัว**: อ่าน db.ts ให้เข้าใจ เพราะ SQL ทุกคำสั่งอยู่ที่นี่
  - บรรทัด 47-64: เปิดฐานข้อมูล (CONNECT)
  - บรรทัด 72-82: Transaction wrapper
  - บรรทัด 182-208: SELECT ผู้ใช้
  - บรรทัด 213-270: SELECT ห้อง (แบบกรอง)
  - บรรทัด 345-355: SELECT ใบจอง
  - บรรทัด 386-408: SELECT JOIN 7 ตาราง
  - บรรทัด 459-483: INSERT ผู้ใช้
  - บรรทัด 527-558: Transaction จอง (สำคัญที่สุด)
  - บรรทัด 569-603: Transaction ยกเลิก
  - บรรทัด 613-636: UPDATE อนุมัติ/ปฏิเสธ
  - บรรทัด 645-661: UPDATE สถานะห้อง (CASE WHEN EXISTS)
  - บรรทัด 716-723: DELETE ห้อง

## 6.4 คำพูดสำคัญที่ไม่ควรพูด

- ห้ามพูดว่า "ไม่รู้ ไม่ได้ทำส่วนนี้" - ทุกคนต้องเข้าใจภาพรวมทั้งหมด
- ห้ามพูดว่า "ใช้ Prisma" - ไม่ได้ใช้ ORM เขียน SQL เอง
- ห้ามพูดว่า "เก็บรหัสผ่านเป็น plaintext" - ใช้ bcrypt hash
- ห้ามพูดว่า "ใช้ MySQL/PostgreSQL" - ใช้ SQLite
- ห้ามสับสน REJECT กับ CANCEL - REJECT คือปฏิเสธ (ADMIN ทำ ไม่มีใบยกเลิก) CANCEL คือยกเลิก (เจ้าของ/ADMIN ทำ มีใบยกเลิก)
