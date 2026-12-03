import type { ResumePoint } from './types';

/** 续播点最多保留多少条（每个视频一条） */
export const MAX_RESUME_POINTS = 100;
/** 超过这个天数没再看过的续播点直接丢掉 */
export const RESUME_TTL_MS = 60 * 24 * 60 * 60 * 1000;
/** 视频时长上限（秒），防止脏数据把播放器 seek 到天上去 */
const MAX_SECONDS = 24 * 60 * 60;

/**
 * 校验 HUD 上报的续播点。
 * 只接受 { key: { time, duration } } 这种形状，单条非法就丢掉，不能整批失败。
 */
export function normalizeResumePatch(input: unknown, now = Date.now()): Record<string, ResumePoint> {
  const result: Record<string, ResumePoint> = {};
  if (!input || typeof input !== 'object') {
    return result;
  }
  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!key || !raw || typeof raw !== 'object') {
      continue;
    }
    const point = raw as Partial<ResumePoint>;
    const time = Number(point.time);
    if (!Number.isFinite(time) || time < 0) {
      continue;
    }
    const duration = Number(point.duration);
    result[key] = {
      time: Math.min(time, MAX_SECONDS),
      duration: Number.isFinite(duration) && duration > 0 ? Math.min(duration, MAX_SECONDS) : 0,
      updatedAt: now,
    };
  }
  return result;
}

/**
 * 校验已经存下来的续播点：保留原来的 updatedAt（否则 TTL 永远算不过期），
 * 丢掉非法和过期记录。
 */
export function sanitizeStoredPoints(
  stored: unknown,
  now = Date.now(),
  ttl = RESUME_TTL_MS,
  limit = MAX_RESUME_POINTS,
): Record<string, ResumePoint> {
  const result: Record<string, ResumePoint> = {};
  if (!stored || typeof stored !== 'object') {
    return result;
  }
  for (const [key, raw] of Object.entries(stored as Record<string, unknown>)) {
    if (!key || !raw || typeof raw !== 'object') {
      continue;
    }
    const point = raw as Partial<ResumePoint>;
    const time = Number(point.time);
    const updatedAt = Number(point.updatedAt);
    if (!Number.isFinite(time) || time < 1 || !Number.isFinite(updatedAt)) {
      continue;
    }
    if (now - updatedAt > ttl) {
      continue;
    }
    const duration = Number(point.duration);
    result[key] = {
      time: Math.min(time, MAX_SECONDS),
      duration: Number.isFinite(duration) && duration > 0 ? Math.min(duration, MAX_SECONDS) : 0,
      updatedAt,
    };
  }
  const kept = Object.entries(result)
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
    .slice(0, Math.max(1, limit));
  return Object.fromEntries(kept);
}

/**
 * 合并 + 裁剪：按 updatedAt 保留最新的 limit 条。
 * HUD 每几秒写一次，表不能无限长，所以每次合并都顺手裁一遍。
 */
export function mergeResumePoints(
  current: Record<string, ResumePoint>,
  incoming: Record<string, ResumePoint>,
  now = Date.now(),
  limit = MAX_RESUME_POINTS,
  ttl = RESUME_TTL_MS,
): Record<string, ResumePoint> {
  const merged: Record<string, ResumePoint> = sanitizeStoredPoints(current, now, ttl, Number.MAX_SAFE_INTEGER);

  for (const [key, point] of Object.entries(incoming ?? {})) {
    if (!key || !point || !Number.isFinite(point.time)) {
      continue;
    }
    // time < 1 = 看到了片尾：删掉这条记录，下次从头开始
    if (point.time < 1) {
      delete merged[key];
      continue;
    }
    merged[key] = {
      time: Math.min(point.time, MAX_SECONDS),
      duration: Number.isFinite(point.duration) && point.duration > 0 ? Math.min(point.duration, MAX_SECONDS) : 0,
      updatedAt: now,
    };
  }

  const kept = Object.entries(merged)
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
    .slice(0, Math.max(1, limit));
  return Object.fromEntries(kept);
}
