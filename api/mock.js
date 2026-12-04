/**
 * Mock generation: Planner → Coding → Validate as chat turns
 * (Thinking overwrite stream, then answer body stream).
 * @typedef {import('./types.js').GenerateRequest} GenerateRequest
 * @typedef {import('./types.js').GenerateHandlers} GenerateHandlers
 * @typedef {import('./types.js').AgentStage} AgentStage
 * @typedef {import('./types.js').TimelineKind} TimelineKind
 */

/**
 * @param {number} ms
 * @param {AbortSignal} [signal]
 */
function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * @param {string} text
 * @param {(chunk: string) => void} onChunk
 * @param {AbortSignal} [signal]
 */
async function streamText(text, onChunk, signal) {
  const size = 28;
  for (let i = 0; i < text.length; i += size) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    onChunk(text.slice(i, i + size));
    await Promise.resolve();
  }
}

/**
 * @param {AgentStage} stage
 * @param {TimelineKind} kind
 * @param {string} full
 * @param {GenerateHandlers} handlers
 * @param {boolean} overwrite
 */
async function emitBlock(stage, kind, full, handlers, overwrite) {
  const { onEvent, signal } = handlers;
  onEvent({ stage, kind, content: '', overwrite, phase: 'start' });

  let buffer = '';
  await streamText(
    full,
    (chunk) => {
      buffer += chunk;
      onEvent({ stage, kind, content: buffer, overwrite, phase: 'delta' });
    },
    signal
  );

  onEvent({ stage, kind, content: buffer, overwrite, phase: 'done' });
  await sleep(60, signal);
}

/**
 * @param {string} prompt
 * @param {string} [templateId]
 */
function buildScripts(prompt, templateId) {
  const topic = prompt.trim().slice(0, 80) || 'your product idea';
  const tag = templateId ? ` (template: ${templateId})` : '';

  return {
    plannerThinking: [
      `Clarifying the goal for "${topic}"${tag}…`,
      'Scoping an MVP: one primary screen, clear empty states, minimal stack.',
      'Risks: scope creep, weak CTA, missing mobile layout.',
    ].join('\n'),
    plannerAnswer: [
      `I'll build a focused MVP for: ${topic}`,
      '',
      'Plan:',
      '1. Define the core user flow and primary screen.',
      '2. Sketch layout, states, and key actions.',
      '3. Ship HTML + CSS + vanilla JS first.',
      '4. Validate with a short acceptance checklist.',
    ].join('\n'),
    codingThinking: [
      'Selecting a compact scaffold…',
      'Wiring state, render loop, and empty state next.',
    ].join('\n'),
    codingAnswer: [
      '<!-- Generated scaffold (mock) -->',
      '<main class="app">',
      '  <header class="app-header">',
      `    <h1>${escapeHtml(topic)}</h1>`,
      '  </header>',
      '  <section class="app-body" id="root"></section>',
      '</main>',
      '',
      '<script>',
      '  const state = { items: [], running: false };',
      '  function render() {',
      '    const root = document.getElementById("root");',
      '    root.innerHTML = state.items.map(renderItem).join("") || emptyState();',
      '  }',
      '  function emptyState() {',
      '    return `<p class="empty">Nothing here yet — add your first item.</p>`;',
      '  }',
      '  render();',
      '</script>',
    ].join('\n'),
    validateThinking: [
      'Checking plan coverage vs scaffold…',
      'Confirming empty state, MVP scope, and next steps.',
    ].join('\n'),
    validateAnswer: [
      '校验通过（Mock）:',
      '✓ Prompt understood and scoped to MVP',
      '✓ Thinking plan covers flow + risks',
      '✓ Coding scaffold includes layout + state + empty state',
      '✓ Ready for next iteration (styles / persistence / deploy)',
    ].join('\n'),
  };
}

/** @param {string} value */
function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * @param {GenerateRequest} request
 * @param {GenerateHandlers} handlers
 */
export async function runMockGenerate(request, handlers) {
  const scripts = buildScripts(request.prompt, request.templateId);

  /** @type {{ stage: AgentStage, thinking: string, answer: string }[]} */
  const stages = [
    { stage: 'planner', thinking: scripts.plannerThinking, answer: scripts.plannerAnswer },
    { stage: 'coding', thinking: scripts.codingThinking, answer: scripts.codingAnswer },
    { stage: 'validate', thinking: scripts.validateThinking, answer: scripts.validateAnswer },
  ];

  for (const step of stages) {
    await emitBlock(step.stage, 'thinking', step.thinking, handlers, true);
    await emitBlock(step.stage, 'answer', step.answer, handlers, false);
  }
}
