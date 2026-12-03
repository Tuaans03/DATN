'use client';
import { useEffect, useState } from 'react';
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch('/api' + path, {
    ...options,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const raw = await response.text();
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    body = { error: raw || 'Máy chủ không trả dữ liệu.' };
  }
  if (!response.ok)
    throw new Error(
      body.error || body.message || 'Yêu cầu không hợp lệ. Vui lòng kiểm tra dữ liệu.',
    );
  return body as T;
}
export const post = <T>(path: string, body: unknown = {}) =>
  api<T>(path, { method: 'POST', body: JSON.stringify(body) });
export const put = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'PUT', body: JSON.stringify(body) });
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(!!path),
    [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    if (!path) {
      setLoading(false);
      setData(null);
      return;
    }
    setLoading(true);
    setError('');
    api<T>(path)
      .then((d) => {
        if (live) setData(d);
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [path, version]);
  return { data, error, loading, reload: () => setVersion((v) => v + 1), setData };
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Có lỗi xảy ra.');
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run, setError };
}
export const date = (value: string) => new Date(value).toLocaleDateString('vi-VN');
export const short = (value: string) =>
  value.length > 18 ? value.slice(0, 8) + '…' + value.slice(-6) : value;

export const del = <T>(path: string, body?: unknown) =>
  api<T>(path, {
    method: 'DELETE',
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
export const upload = async (
  file: File,
  purpose: 'avatar' | 'cover' | 'resource' | 'assignment' | 'template_logo',
) => {
  const form = new FormData();
  form.append('file', file);
  const response = await fetch('/api/uploads?purpose=' + encodeURIComponent(purpose), {
    method: 'POST',
    body: form,
    credentials: 'same-origin',
  });
  const raw = await response.text();
  let body: { url?: string; key?: string; error?: string } = {};
  try {
    body = JSON.parse(raw);
  } catch {
    body = { error: raw || 'Máy chủ không trả dữ liệu.' };
  }
  if (!response.ok) throw new Error(body.error || 'Không thể tải tệp lên.');
  return body as { key: string; url: string; expires_in: number };
};
