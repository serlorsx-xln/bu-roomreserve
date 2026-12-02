# ─── ระบบจองห้องเรียน BU RoomReserve — Docker image ───
# build ทีเดียว: ติดตั้ง → คอมไพล์ → รันด้วยไฟล์ที่จำเป็นเท่านั้น (standalone)

FROM node:24-alpine AS builder
WORKDIR /app

# ติดตั้ง dependencies ก่อน เพื่อใช้แคชของ Docker เมื่อ package.json ไม่เปลี่ยน
# --include=dev: บังคับติดตั้ง devDependencies เสมอ แม้ NODE_ENV=production ถูกส่งเข้ามาตอน build
# (Coolify ตั้ง NODE_ENV=production แบบ "Available at Buildtime" ซึ่งทำให้ npm ci ข้าม devDeps)
COPY package.json package-lock.json* ./
RUN npm ci --include=dev

# คอมไพล์แอป (output: "standalone" ใน next.config.ts)
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ─── ตัวรันจริง — ไฟล์น้อยที่สุด ───
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 TZ=Asia/Bangkok

# ผู้ใช้ที่ไม่ใช่ root (ความปลอดภัย)
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

# โปรแกรมจัดการฐานข้อมูล sqlite-web (แบบ phpMyAdmin สำหรับ SQLite) เปิดผ่านเว็บที่ /db
# รันในเครื่องเดียวกันที่ 127.0.0.1:8081 ภายนอกเข้าตรงไม่ได้ ต้องผ่าน src/app/db ซึ่งตรวจว่าเป็นผู้ดูแลระบบ
RUN apk add --no-cache python3 py3-pip \
 && pip install --no-cache-dir --break-system-packages sqlite-web==0.8.2

# ไฟล์ standalone + static + public จากขั้นคอมไพล์
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
# โครงสร้างฐานข้อมูล (สร้างตารางตอนเปิดแอปครั้งแรกถ้ายังไม่มี) และสคริปต์เติมข้อมูลตัวอย่าง
COPY --from=builder --chown=nextjs:nodejs /app/sql ./sql
COPY --from=builder --chown=nextjs:nodejs /app/scripts/seed.mjs ./scripts/seed.mjs
# bcryptjs สำหรับ scripts/seed.mjs (คัดลอกแบบเจาะจง)
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/bcryptjs ./node_modules/bcryptjs

# ฐานข้อมูล SQLite อยู่ใน volume เพื่อให้ข้อมูลอยู่รอดตอน container สร้างใหม่
RUN mkdir -p /app/data && chown nextjs:nodejs /app/data
ENV DATABASE_PATH=/app/data/dev.db
# เปลี่ยนค่านี้แล้ว deploy = ล้างและเติมข้อมูลตัวอย่างใหม่ 1 ครั้ง (ล่าสุด: ก่อนนำเสนอ 2 ธ.ค. 2569)
ENV RESEED_TOKEN=2026-12-02
VOLUME /app/data

USER nextjs
EXPOSE 3000
ENV PORT=3000 HOSTNAME=0.0.0.0

# เติมข้อมูลตัวอย่างเฉพาะเมื่อฐานข้อมูลยังว่าง (ครั้งแรกเท่านั้น) แล้วเปิด sqlite-web (อ่านอย่างเดียว -r) และเซิร์ฟเวอร์เว็บ
# ล้างแล้วเติมข้อมูลใหม่ครั้งเดียว: ตั้ง RESEED_TOKEN เป็นค่าใหม่แล้ว deploy (จำค่าล่าสุดไว้ใน /app/data/.reseed restart ซ้ำจึงไม่ล้างอีก)
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null 2>&1 || exit 1

CMD ["sh", "-c", "if [ -n \"$RESEED_TOKEN\" ] && [ \"$(cat /app/data/.reseed 2>/dev/null)\" != \"$RESEED_TOKEN\" ]; then node scripts/seed.mjs && echo \"$RESEED_TOKEN\" > /app/data/.reseed; else node scripts/seed.mjs --if-empty; fi && (sqlite_web -H 127.0.0.1 -p 8081 -x -q -r -f -u /db \"$DATABASE_PATH\" > /tmp/sqlite-web.log 2>&1 &) && node server.js"]
