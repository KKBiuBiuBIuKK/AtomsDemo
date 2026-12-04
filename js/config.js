/**
 * App config persisted in localStorage.
 * @typedef {import('../api/types.js').AppConfig} AppConfig
 * @typedef {import('../api/types.js').GenerationMode} GenerationMode
 * @typedef {import('../api/types.js').LLMConfig} LLMConfig
 */

const STORAGE_KEY = 'atoms_demo_llm_config';

/** @type {AppConfig} */
export const DEFAULT_CONFIG = {
  mode: 'mock',
  llm: {
    baseURL: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
  },
};

/**
 * @returns {AppConfig}
 */
export function loadConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_CONFIG);
    const parsed = JSON.parse(raw);
    return {
      mode: parsed.mode === 'llm' ? 'llm' : 'mock',
      llm: {
        baseURL: String(parsed.llm?.baseURL || DEFAULT_CONFIG.llm.baseURL),
        apiKey: String(parsed.llm?.apiKey || ''),
        model: String(parsed.llm?.model || DEFAULT_CONFIG.llm.model),
      },
    };
  } catch {
    return structuredClone(DEFAULT_CONFIG);
  }
}

/**
 * @param {AppConfig} config
 */
export function saveConfig(config) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      mode: config.mode,
      llm: {
        baseURL: config.llm.baseURL,
        apiKey: config.llm.apiKey,
        model: config.llm.model,
      },
    })
  );
}

/**
 * @param {Partial<AppConfig> & { llm?: Partial<LLMConfig> }} patch
 * @returns {AppConfig}
 */
export function updateConfig(patch) {
  const current = loadConfig();
  const next = {
    mode: patch.mode ?? current.mode,
    llm: {
      ...current.llm,
      ...(patch.llm || {}),
    },
  };
  saveConfig(next);
  return next;
}

/**
 * @param {AppConfig} config
 */
export function hasApiKey(config) {
  return Boolean(config.llm.apiKey?.trim());
}
