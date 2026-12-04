/**
 * Chat history persistence (localStorage).
 * @typedef {import('../api/types.js').AgentStage} AgentStage
 */

const STORAGE_KEY = 'atoms_demo_chat_history';
const MAX_SESSIONS = 40;

/**
 * @typedef {Object} HistoryTurn
 * @property {AgentStage} stage
 * @property {string} thinking
 * @property {string} answer
 */

/**
 * @typedef {Object} HistorySession
 * @property {string} id
 * @property {string} prompt
 * @property {number} createdAt
 * @property {HistoryTurn[]} turns
 */

/**
 * @returns {HistorySession[]}
 */
export function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s) => s && typeof s.prompt === 'string' && Array.isArray(s.turns))
      .map((s) => ({
        id: String(s.id || createId()),
        prompt: String(s.prompt),
        createdAt: Number(s.createdAt) || Date.now(),
        turns: s.turns.map((t) => ({
          stage: /** @type {AgentStage} */ (t.stage === 'coding' || t.stage === 'validate' ? t.stage : 'planner'),
          thinking: String(t.thinking || ''),
          answer: String(t.answer || ''),
        })),
      }));
  } catch {
    return [];
  }
}

/**
 * @param {HistorySession[]} sessions
 */
export function saveHistory(sessions) {
  const trimmed = sessions.slice(-MAX_SESSIONS);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
}

/**
 * @param {HistorySession} session
 * @returns {HistorySession[]}
 */
export function appendSession(session) {
  const next = [...loadHistory(), session];
  saveHistory(next);
  return next;
}

/**
 * Replace the last session if id matches, otherwise append.
 * Used to periodically persist an in-progress / just-finished run.
 * @param {HistorySession} session
 * @returns {HistorySession[]}
 */
export function upsertSession(session) {
  const list = loadHistory();
  const idx = list.findIndex((s) => s.id === session.id);
  if (idx >= 0) list[idx] = session;
  else list.push(session);
  saveHistory(list);
  return list;
}

export function clearHistory() {
  localStorage.removeItem(STORAGE_KEY);
}

export function createId() {
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
