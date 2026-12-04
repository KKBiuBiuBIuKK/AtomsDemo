/**
 * Settings modal: mode + LLM credentials.
 * @typedef {import('../../api/types.js').AppConfig} AppConfig
 * @typedef {import('../../api/types.js').GenerationMode} GenerationMode
 */

/**
 * @param {{
 *   backdrop: HTMLElement,
 *   form: HTMLFormElement,
 *   closeBtn: HTMLElement,
 *   clearKeyBtn: HTMLElement,
 *   getConfig: () => AppConfig,
 *   onSave: (config: AppConfig) => void,
 * }} options
 */
export function createSettingsController(options) {
  const { backdrop, form, closeBtn, clearKeyBtn, getConfig, onSave } = options;

  function open() {
    syncForm(getConfig());
    backdrop.hidden = false;
    backdrop.classList.remove('is-hidden');
    const first = form.querySelector('input:not([type="hidden"])');
    if (first instanceof HTMLElement) first.focus();
  }

  function close() {
    backdrop.classList.add('is-hidden');
    backdrop.hidden = true;
  }

  /**
   * @param {AppConfig} config
   */
  function syncForm(config) {
    const modeInputs = form.querySelectorAll('input[name="mode"]');
    modeInputs.forEach((input) => {
      if (input instanceof HTMLInputElement) {
        input.checked = input.value === config.mode;
      }
    });
    /** @type {HTMLInputElement} */ (form.elements.namedItem('baseURL')).value =
      config.llm.baseURL;
    /** @type {HTMLInputElement} */ (form.elements.namedItem('apiKey')).value = config.llm.apiKey;
    /** @type {HTMLInputElement} */ (form.elements.namedItem('model')).value = config.llm.model;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    /** @type {AppConfig} */
    const next = {
      mode: data.get('mode') === 'llm' ? 'llm' : 'mock',
      llm: {
        baseURL: String(data.get('baseURL') || '').trim(),
        apiKey: String(data.get('apiKey') || '').trim(),
        model: String(data.get('model') || '').trim(),
      },
    };
    onSave(next);
    close();
  });

  closeBtn.addEventListener('click', close);
  clearKeyBtn.addEventListener('click', () => {
    /** @type {HTMLInputElement} */ (form.elements.namedItem('apiKey')).value = '';
  });

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !backdrop.hidden) close();
  });

  return { open, close, syncForm };
}

/**
 * Sync hero mode buttons + hint text.
 * @param {GenerationMode} mode
 * @param {{ mockBtn: HTMLElement, llmBtn: HTMLElement, hint: HTMLElement }} refs
 */
export function syncModeBar(mode, refs) {
  refs.mockBtn.classList.toggle('is-active', mode === 'mock');
  refs.llmBtn.classList.toggle('is-active', mode === 'llm');
  refs.hint.textContent =
    mode === 'mock'
      ? 'Offline demo — no API key needed'
      : 'Uses OpenAI-compatible API with your key';
}
