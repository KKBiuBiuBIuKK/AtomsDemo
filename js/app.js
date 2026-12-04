import { generate } from '../api/generate.js?v=chat-history-1';
import { loadConfig, saveConfig, hasApiKey } from './config.js?v=chat-history-1';
import { mountTemplates } from './ui/templates.js?v=chat-history-1';
import { TimelineView } from './ui/timeline.js?v=chat-history-1';
import { createSettingsController, syncModeBar } from './ui/settings.js?v=chat-history-1';
import { loadHistory, upsertSession, clearHistory } from './history.js?v=chat-history-1';

const promptInput = /** @type {HTMLTextAreaElement} */ (document.getElementById('prompt-input'));
const btnStart = /** @type {HTMLButtonElement} */ (document.getElementById('btn-start'));
const btnSettings = /** @type {HTMLButtonElement} */ (document.getElementById('btn-settings'));
const btnAttach = /** @type {HTMLButtonElement} */ (document.getElementById('btn-attach'));
const btnClearHistory = /** @type {HTMLButtonElement | null} */ (
  document.getElementById('btn-clear-history')
);
const statusLine = /** @type {HTMLElement} */ (document.getElementById('status-line'));
const templateGrid = /** @type {HTMLElement} */ (document.getElementById('template-grid'));

const modeMockBtn = /** @type {HTMLElement} */ (document.getElementById('mode-mock'));
const modeLlmBtn = /** @type {HTMLElement} */ (document.getElementById('mode-llm'));
const modeHint = /** @type {HTMLElement} */ (document.getElementById('mode-hint'));

const settingsBackdrop = /** @type {HTMLElement} */ (document.getElementById('settings-backdrop'));
const settingsForm = /** @type {HTMLFormElement} */ (document.getElementById('settings-form'));
const btnCloseSettings = /** @type {HTMLElement} */ (document.getElementById('btn-close-settings'));
const btnClearKey = /** @type {HTMLElement} */ (document.getElementById('btn-clear-key'));

let config = loadConfig();
/** @type {string | undefined} */
let selectedTemplateId;
/** @type {AbortController | null} */
let activeRun = null;

const timeline = new TimelineView({
  section: /** @type {HTMLElement} */ (document.getElementById('timeline-section')),
  thread: /** @type {HTMLElement} */ (document.getElementById('chat-thread')),
  pills: /** @type {HTMLElement} */ (document.getElementById('stage-pills')),
});

timeline.onSessionUpdate = (session) => {
  upsertSession(session);
};

const settings = createSettingsController({
  backdrop: settingsBackdrop,
  form: settingsForm,
  closeBtn: btnCloseSettings,
  clearKeyBtn: btnClearKey,
  getConfig: () => config,
  onSave: (next) => {
    config = next;
    saveConfig(config);
    applyModeUI();
    setStatus('Settings saved to localStorage.', 'ok');
  },
});

function applyModeUI() {
  syncModeBar(config.mode, {
    mockBtn: modeMockBtn,
    llmBtn: modeLlmBtn,
    hint: modeHint,
  });
}

/**
 * @param {string} message
 * @param {'ok' | 'error' | ''} [kind]
 */
function setStatus(message, kind = '') {
  statusLine.textContent = message;
  statusLine.classList.toggle('is-error', kind === 'error');
  statusLine.classList.toggle('is-ok', kind === 'ok');
}

/**
 * @param {'mock' | 'llm'} mode
 */
function setMode(mode) {
  config = { ...config, mode };
  saveConfig(config);
  applyModeUI();
  if (mode === 'llm' && !hasApiKey(config)) {
    setStatus('LLM mode selected — add your API key in Settings.', '');
  } else {
    setStatus(mode === 'mock' ? 'Mock mode ready.' : 'LLM mode ready.', 'ok');
  }
}

function restoreHistory() {
  const sessions = loadHistory();
  if (!sessions.length) return;
  timeline.loadHistory(sessions);
  setStatus(`Restored ${sessions.length} past session(s). Scroll up to review.`, 'ok');
}

mountTemplates(templateGrid, (template) => {
  selectedTemplateId = template.id;
  promptInput.value = template.prompt;
  setStatus(`Opened ${template.title} on atoms.dev — prompt filled for local Start.`, 'ok');
});

modeMockBtn.addEventListener('click', () => setMode('mock'));
modeLlmBtn.addEventListener('click', () => setMode('llm'));
btnSettings.addEventListener('click', () => settings.open());
btnAttach.addEventListener('click', () => {
  setStatus('Attachments are not enabled in this demo.', '');
});

btnClearHistory?.addEventListener('click', () => {
  if (!loadHistory().length && !timeline.getActiveSession()) {
    setStatus('No chat history to clear.', '');
    return;
  }
  const ok = window.confirm('Clear all saved chat history on this browser?');
  if (!ok) return;
  clearHistory();
  timeline.clearAll();
  setStatus('Chat history cleared.', 'ok');
});

btnStart.addEventListener('click', () => {
  void startGeneration();
});

promptInput.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault();
    void startGeneration();
  }
});

async function startGeneration() {
  const prompt = promptInput.value.trim();
  if (!prompt) {
    setStatus('Please enter a prompt, or click a template card.', 'error');
    promptInput.focus();
    return;
  }

  if (config.mode === 'llm' && !hasApiKey(config)) {
    setStatus('LLM mode needs an API key. Opening Settings…', 'error');
    settings.open();
    return;
  }

  if (activeRun) {
    activeRun.abort();
    activeRun = null;
  }

  const controller = new AbortController();
  activeRun = controller;

  btnStart.classList.add('is-busy');
  btnStart.disabled = true;

  try {
    timeline.startRun(prompt);
    timeline.show();
    setStatus(
      config.mode === 'mock'
        ? 'Streaming chat: Thinking → answer for each stage…'
        : `Calling LLM (${config.llm.model})…`,
      ''
    );

    await generate(
      {
        prompt,
        mode: config.mode,
        llm: config.llm,
        templateId: selectedTemplateId,
      },
      {
        signal: controller.signal,
        onEvent: (event) => timeline.handleEvent(event),
      }
    );
    timeline.flush();
    const session = timeline.getActiveSession();
    if (session) upsertSession(session);
    setStatus('Done. Scroll up to browse earlier messages.', 'ok');
  } catch (error) {
    const session = timeline.getActiveSession();
    if (session?.turns?.length) upsertSession(session);
    if (error instanceof DOMException && error.name === 'AbortError') {
      setStatus('Generation cancelled.', '');
    } else {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(message, 'error');
    }
  } finally {
    if (activeRun === controller) activeRun = null;
    btnStart.classList.remove('is-busy');
    btnStart.disabled = false;
  }
}

applyModeUI();
restoreHistory();
if (!loadHistory().length) {
  setStatus('Pick a template or type a prompt, then Start.', '');
}
