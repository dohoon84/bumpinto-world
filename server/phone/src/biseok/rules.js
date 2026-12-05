// [biseok] 비석치기 랭킹 규칙 — 보상 없음(전광판 표시만). 서버·클라이언트가 같이 쓴다.
const KST = 9 * 3600e3;
export const kstDayKey = (ms) => new Date(ms + KST).toISOString().slice(0, 10);

// 점수: 명중 +100(라운드당 1번), 이긴 라운드 400·400·600·600·800. 스테이지당 최대 2승 + 명중 3번.
//   최대 = 2 × (400 + 400 + 600 + 600 + 800) + 5 × 3 × 100 = 7,100
export const MAX_SCORE = 7100;
export const MAX_LEVEL = 5;

export function plausibleBiseokRun({ score, level, durationMs } = {}) {
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) return { ok: false, reason: 'score' };
  if (score % 100 !== 0) return { ok: false, reason: 'step' };
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return { ok: false, reason: 'level' };
  // 한 번 던지는 데 최소 약 2초(조준·비행·판정). 점수 100 당 한 번은 던져야 한다.
  if (score > 0 && Number(durationMs) < (score / 100) * 2000 * 0.5) return { ok: false, reason: 'fast' };
  return { ok: true };
}

export function rankRows(rows) {
  return [...rows].sort((a, b) => b.score - a.score || a.at - b.at).map((r, i) => ({ ...r, rank: i + 1 }));
}
