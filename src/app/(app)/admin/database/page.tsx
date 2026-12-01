// หน้า "ฐานข้อมูล" (เฉพาะผู้ดูแลระบบ): ดูข้อมูลจริงในตารางทั้ง 6 ของฐานข้อมูลที่ระบบกำลังใช้อยู่ อ่านอย่างเดียว
// ใช้ตอนสาธิต: ทำรายการบนหน้าเว็บ แล้วเปิดหน้านี้เพื่อดูแถวที่ INSERT / UPDATE / DELETE จริงในตาราง
import type { Metadata } from "next";
import { PageContainer, PageHeader } from "@/components/page";
import { UrlTabs } from "@/components/url-tabs";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth";
import { countTableRows, DB_TABLES, readTable, type DbTableName, type DbValue } from "@/lib/db";
import type { SearchParams } from "@/lib/search-params";

export const metadata: Metadata = { title: "ฐานข้อมูล" };

const ROW_LIMIT = 200;

/** รหัสผ่านเก็บเป็นค่าเข้ารหัส bcrypt แสดงแค่ส่วนต้นพอให้เห็นรูปแบบ */
function displayValue(column: string, value: DbValue): string {
  if (value === null) return "NULL";
  if (column === "password_hash") return `${String(value).slice(0, 7)}... (bcrypt)`;
  return String(value);
}

export default async function AdminDatabasePage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin("/admin/database");
  const { tab: tabParam } = await searchParams;
  const table: DbTableName = DB_TABLES.includes(tabParam as DbTableName) ? (tabParam as DbTableName) : "reservations";

  // SQL: SELECT COUNT(*) ทุกตาราง | PRAGMA table_info / foreign_key_list | SELECT * ORDER BY rowid DESC LIMIT 200
  const counts = countTableRows();
  const view = readTable(table, ROW_LIMIT);

  return (
    <PageContainer>
      <PageHeader
        title="ฐานข้อมูล"
        description="ข้อมูลจริงในฐานข้อมูลที่ระบบกำลังใช้อยู่ อ่านอย่างเดียว แถวที่เพิ่มล่าสุดอยู่บนสุด ทำรายการบนหน้าอื่นแล้วกลับมาที่หน้านี้เพื่อดูแถวที่เปลี่ยน"
      />

      <UrlTabs value={table} tabs={DB_TABLES.map((name) => ({ value: name, label: name, count: counts[name] }))} />

      <section aria-labelledby="db-structure" className="mb-6 rounded-lg border bg-card p-5">
        <h2 id="db-structure" className="mb-3 text-base font-bold">
          โครงสร้างตาราง {table}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {view.columns.map((column) => (
            <li key={column.name} className="flex max-w-full flex-wrap items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm">
              <span className="font-mono">{column.name}</span>
              <span className="text-muted-foreground">{column.type}</span>
              {column.pk && <Badge>PK</Badge>}
              {column.references && <Badge variant="secondary">FK {column.references}</Badge>}
              {column.notNull && !column.pk && <Badge variant="outline">NOT NULL</Badge>}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted-foreground">
          คำสั่งที่ใช้อ่านข้อมูลด้านล่าง <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">{view.sql}</code>
        </p>
      </section>

      {view.rows.length > 0 ? (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                {view.columns.map((column) => (
                  <TableHead key={column.name} className="font-mono">
                    {column.name}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {view.rows.map((row, index) => (
                <TableRow key={index}>
                  {view.columns.map((column) => (
                    <TableCell
                      key={column.name}
                      className={
                        row[column.name] === null
                          ? "text-muted-foreground"
                          : "max-w-[320px] truncate tabular-nums"
                      }
                      title={displayValue(column.name, row[column.name])}
                    >
                      {displayValue(column.name, row[column.name])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="border-t px-4 py-3 text-sm text-muted-foreground">
            แสดง {view.rows.length} จาก {view.total} แถว
            {view.total > ROW_LIMIT ? ` (แสดงสูงสุด ${ROW_LIMIT} แถวล่าสุด)` : ""}
          </p>
        </div>
      ) : (
        <Empty className="rounded-lg border bg-card py-16">
          <EmptyHeader>
            <EmptyTitle>ตาราง {table} ยังไม่มีข้อมูล</EmptyTitle>
            <EmptyDescription>เมื่อมีการทำรายการบนหน้าเว็บ แถวใหม่จะแสดงที่นี่</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </PageContainer>
  );
}
