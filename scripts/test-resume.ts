/**
 * 续播点纯函数的自测：`pnpm test:resume`
 * 覆盖 HUD 上报的脏数据、过期清理、条数上限、看到片尾当作看完（time=0 删除）。
 */
import {
  MAX_RESUME_POINTS,
  mergeResumePoints,
  normalizeResumePatch,
  RESUME_TTL_MS,
  sanitizeStoredPoints,
} from '../src/shared/resume';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERT: ${message}`);
  }
}

const NOW = Date.UTC(2026, 0, 1);
let checks = 0;

// 1) 上报校验：非法条目丢掉，合法条目补齐 updatedAt
{
  const normalized = normalizeResumePatch(
    {
      'BV1:1': { time: 42, duration: 100 },
      'BV2:2': { time: 'abc', duration: 100 },
      'BV3:3': { time: -5 },
      'BV4:4': null,
      '': { time: 10, duration: 10 },
      'BV5:5': { time: 9e9, duration: 9e9 },
    },
    NOW,
  );
  assert(Object.keys(normalized).length === 2, `should keep 2 entries, got ${Object.keys(normalized)}`);
  assert(normalized['BV1:1']?.time === 42, 'keeps valid time');
  assert(normalized['BV1:1']?.updatedAt === NOW, 'sets updatedAt');
  assert(normalized['BV5:5']?.time === 24 * 60 * 60, 'clamps absurd time');
  checks += 5;
}

// 2) 合并：新值覆盖旧值，不相关 key 保留
{
  const merged = mergeResumePoints(
    {
      'BV1:1': { time: 100, duration: 1000, updatedAt: NOW - 60_000 },
      'BV2:2': { time: 200, duration: 1000, updatedAt: NOW - 30_000 },
    },
    { 'BV1:1': { time: 150, duration: 1000, updatedAt: NOW } },
    NOW,
  );
  assert(merged['BV1:1']?.time === 150, 'overwrites the reported key');
  assert(merged['BV1:1']?.updatedAt === NOW, 'refreshes updatedAt');
  assert(merged['BV2:2']?.time === 200, 'keeps untouched key');
  checks += 3;
}

// 3) 看到片尾（time=0）当作看完：删除记录，下次从头
{
  const merged = mergeResumePoints(
    { 'BV1:1': { time: 980, duration: 1000, updatedAt: NOW - 1000 } },
    { 'BV1:1': { time: 0, duration: 1000, updatedAt: NOW } },
    NOW,
  );
  assert(!('BV1:1' in merged), 'time=0 deletes the entry');
  checks += 1;
}

// 4) 过期清理（60 天）
{
  const fresh = sanitizeStoredPoints(
    {
      old: { time: 50, duration: 100, updatedAt: NOW - RESUME_TTL_MS - 1000 },
      fresh: { time: 50, duration: 100, updatedAt: NOW - 1000 },
    },
    NOW,
  );
  assert(!('old' in fresh), 'drops entries older than TTL');
  assert(fresh.fresh?.time === 50, 'keeps fresh entry');
  checks += 2;
}

// 5) 条数上限：只留最新的 MAX_RESUME_POINTS 条
{
  const many: Record<string, { time: number; duration: number; updatedAt: number }> = {};
  for (let i = 0; i < MAX_RESUME_POINTS + 25; i += 1) {
    many[`BV${i}:1`] = { time: 10 + i, duration: 1000, updatedAt: NOW - i * 1000 };
  }
  const kept = mergeResumePoints(many, {}, NOW);
  assert(Object.keys(kept).length === MAX_RESUME_POINTS, `caps at ${MAX_RESUME_POINTS}`);
  assert(kept['BV0:1']?.time === 10, 'keeps the newest entry');
  assert(!('BV124:1' in kept), 'drops the oldest entries');
  checks += 3;
}

// 6) 同一 key 反复上报（播放中每 5s 一次）不会把表写大
{
  let table: Record<string, { time: number; duration: number; updatedAt: number }> = {};
  for (let i = 0; i < 200; i += 1) {
    table = mergeResumePoints(table, normalizeResumePatch({ 'BV1:1': { time: i, duration: 1000 } }, NOW + i), NOW + i);
  }
  assert(Object.keys(table).length === 1, 'single key stays single');
  assert(table['BV1:1']?.time === 199, 'last report wins');
  checks += 2;
}

console.log(`resume tests passed (${checks} checks)`);
