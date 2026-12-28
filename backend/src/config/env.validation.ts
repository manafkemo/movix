export interface EnvironmentVariables {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  DATABASE_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ACCESS_TTL: string;
  JWT_REFRESH_TTL: string;
  CORS_ORIGINS: string;
  ENABLE_SWAGGER: boolean;
}

export function validateEnv(raw: Record<string, unknown>): EnvironmentVariables {
  const nodeEnv = (raw.NODE_ENV as string) || 'development';
  const port = Number(raw.PORT ?? 3000);
  const databaseUrl = String(raw.DATABASE_URL ?? '').trim();
  const jwtAccessSecret = String(raw.JWT_ACCESS_SECRET ?? '').trim();
  const jwtRefreshSecret = String(raw.JWT_REFRESH_SECRET ?? '').trim();
  const jwtAccessTtl = String(raw.JWT_ACCESS_TTL ?? '15m').trim();
  const jwtRefreshTtl = String(raw.JWT_REFRESH_TTL ?? '7d').trim();
  const corsOrigins = String(raw.CORS_ORIGINS ?? 'http://localhost:5173').trim();
  const enableSwagger = String(raw.ENABLE_SWAGGER ?? (nodeEnv !== 'production')).toLowerCase() === 'true';

  const errors: string[] = [];

  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    errors.push('NODE_ENV must be one of development, test, production.');
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push('PORT must be a valid TCP port between 1 and 65535.');
  }

  if (!databaseUrl) {
    errors.push('DATABASE_URL is required.');
  }

  if (jwtAccessSecret.length < 32) {
    errors.push('JWT_ACCESS_SECRET must be at least 32 characters long.');
  }

  if (jwtRefreshSecret.length < 32) {
    errors.push('JWT_REFRESH_SECRET must be at least 32 characters long.');
  }

  if (jwtAccessSecret && jwtRefreshSecret && jwtAccessSecret === jwtRefreshSecret) {
    errors.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different values.');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}`);
  }

  return {
    NODE_ENV: nodeEnv as EnvironmentVariables['NODE_ENV'],
    PORT: port,
    DATABASE_URL: databaseUrl,
    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    JWT_ACCESS_TTL: jwtAccessTtl,
    JWT_REFRESH_TTL: jwtRefreshTtl,
    CORS_ORIGINS: corsOrigins,
    ENABLE_SWAGGER: enableSwagger,
  };
}
