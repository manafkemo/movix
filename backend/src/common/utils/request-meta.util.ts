import { Request } from 'express';

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

export function extractRequestMeta(req: Request): RequestMeta {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0]?.trim()
      : req.ip || req.socket?.remoteAddress || null;
  const userAgentHeader = req.headers['user-agent'];

  return {
    ipAddress: rawIp ? rawIp.slice(0, 64) : null,
    userAgent: typeof userAgentHeader === 'string' ? userAgentHeader.slice(0, 255) : null,
  };
}
