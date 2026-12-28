import { badRequest } from './errors';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function assertUuid(value: string, label = 'المعرّف'): string {
  if (!UUID_RE.test(value)) {
    throw badRequest(`${label} غير صالح.`);
  }
  return value;
}

export function assertEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email)) {
    throw badRequest('يرجى إدخال بريد إلكتروني صحيح.');
  }
  return email;
}

export function assertString(value: unknown, minLen: number, message: string): string {
  const str = typeof value === 'string' ? value.trim() : '';
  if (str.length < minLen) {
    throw badRequest(message);
  }
  return str;
}

export function optionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function assertNonNegativeNumber(value: unknown, message: string): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw badRequest(message);
  }
  return num;
}

export function assertEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  message: string,
): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw badRequest(message);
  }
  return value as T;
}

export function parsePagination(searchParams: URLSearchParams): {
  page: number;
  limit: number;
  offset: number;
} {
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);
  const rawLimit = Number.parseInt(searchParams.get('limit') || '20', 10) || 20;
  const limit = Math.min(100, Math.max(1, rawLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return {};
    }
    return body as Record<string, unknown>;
  } catch {
    throw badRequest('صيغة JSON غير صالحة.');
  }
}

export function dateEndIso(dateStr: string): string {
  if (dateStr.length <= 10) {
    return `${dateStr}T23:59:59.999Z`;
  }
  return new Date(dateStr).toISOString();
}

export function dateStartIso(dateStr: string): string {
  if (dateStr.length <= 10) {
    return `${dateStr}T00:00:00.000Z`;
  }
  return new Date(dateStr).toISOString();
}
