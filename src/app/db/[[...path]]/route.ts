// /db = ประตูเข้าโปรแกรมจัดการฐานข้อมูล sqlite-web (https://github.com/coleifer/sqlite-web)
// sqlite-web รันอยู่ในเซิร์ฟเวอร์เดียวกันที่ 127.0.0.1:8081 (ดู Dockerfile) ภายนอกเข้าตรงไม่ได้
// ไฟล์นี้ตรวจว่าเป็นผู้ดูแลระบบก่อน แล้วจึงส่งคำขอต่อไปให้ sqlite-web และส่งผลกลับมาตามเดิม
import { getCurrentUser } from "@/lib/auth";

const UPSTREAM = process.env.SQLITE_WEB_URL ?? "http://127.0.0.1:8081";

// header ที่ผูกกับการเชื่อมต่อแต่ละช่วง ห้ามส่งต่อ
const HOP_BY_HOP = ["connection", "keep-alive", "transfer-encoding", "upgrade", "host", "content-length"];

async function forward(request: Request): Promise<Response> {
  const user = await getCurrentUser();
  const url = new URL(request.url);
  if (!user) {
    // ใช้ path อย่างเดียว ไม่ใช้ request.url เพราะบนเซิร์ฟเวอร์ request.url เป็นที่อยู่ภายใน (0.0.0.0:3000)
    return new Response(null, {
      status: 303,
      headers: { location: `/login?next=${encodeURIComponent(url.pathname)}` },
    });
  }
  if (user.role !== "ADMIN") {
    return new Response("เฉพาะผู้ดูแลระบบ", { status: 403 });
  }

  const headers = new Headers(request.headers);
  for (const name of HOP_BY_HOP) headers.delete(name);
  headers.delete("accept-encoding"); // ให้ส่งกลับแบบไม่บีบอัด จะได้ส่งต่อได้ตรง ๆ

  let upstream: Response;
  try {
    upstream = await fetch(`${UPSTREAM}${url.pathname}${url.search}`, {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer(),
      redirect: "manual",
    });
  } catch {
    return new Response("โปรแกรมจัดการฐานข้อมูลยังไม่พร้อม ลองใหม่อีกครั้ง", { status: 502 });
  }

  const responseHeaders = new Headers(upstream.headers);
  for (const name of HOP_BY_HOP) responseHeaders.delete(name);
  responseHeaders.delete("content-encoding");
  responseHeaders.set("cache-control", "no-store");
  // sqlite-web redirect ด้วยที่อยู่ภายใน (127.0.0.1:8081/...) แปลงเหลือแค่ path ให้เบราว์เซอร์ใช้ได้
  const location = responseHeaders.get("location");
  if (location?.startsWith(UPSTREAM)) responseHeaders.set("location", location.slice(UPSTREAM.length) || "/");
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export const dynamic = "force-dynamic";
export { forward as GET, forward as POST, forward as HEAD };
