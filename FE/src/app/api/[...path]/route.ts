import { NextRequest } from 'next/server';
export const dynamic = 'force-dynamic';
async function proxy(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (path.some((p) => !/^[a-zA-Z0-9-]+$/.test(p)))
    return Response.json({ error: 'Đường dẫn không hợp lệ.' }, { status: 400 });
  const base = process.env.API_URL || 'http://127.0.0.1:8080';
  const url = new URL('/api/' + path.join('/'), base);
  url.search = request.nextUrl.search;
  const headers = new Headers();
  for (const key of ['cookie', 'content-type', 'origin']) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  try {
    const response = await fetch(url, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
      cache: 'no-store',
      signal: AbortSignal.timeout(30000),
      redirect: 'error',
    });
    const output = new Headers({
      'Content-Type': response.headers.get('content-type') || 'application/json',
      'Cache-Control': 'no-store',
    });
    for (const cookie of response.headers.getSetCookie()) output.append('Set-Cookie', cookie);
    return new Response(response.body, { status: response.status, headers: output });
  } catch {
    return Response.json(
      { error: 'Không kết nối được API Rust. Kiểm tra backend đang chạy và cấu hình API_URL.' },
      { status: 503 },
    );
  }
}
export { proxy as GET, proxy as POST, proxy as PUT, proxy as DELETE };
