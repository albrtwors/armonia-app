import { sql, type AnyColumn, type SQL } from 'drizzle-orm';

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function likePattern(column: AnyColumn | SQL, value: string): SQL {
  return sql`${column} LIKE ${`%${escapeLike(value)}%`} ESCAPE '\\'`;
}

export function jsonLikePattern(column: AnyColumn | SQL, value: string): SQL {
  return likePattern(column, JSON.stringify(value));
}

export function parseStringArray(value: string | null | undefined): string[] {
  if (typeof value !== 'string' || !value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function normalizeStringArray(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    const key = trimmed.toLocaleLowerCase();
    if (!trimmed || seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}
