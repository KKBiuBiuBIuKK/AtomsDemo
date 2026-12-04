/**
 * OpenAI-compatible streaming chat client + staged chat turns.
 * @typedef {import('./types.js').LLMConfig} LLMConfig
 * @typedef {import('./types.js').ChatMessage} ChatMessage
 * @typedef {import('./types.js').GenerateRequest} GenerateRequest
 * @typedef {import('./types.js').GenerateHandlers} GenerateHandlers
 * @typedef {import('./types.js').AgentStage} AgentStage
 */

/**
 * @param {string} baseURL
 */
function normalizeBaseURL(baseURL) {
  return baseURL.replace(/\/+$/, '');
}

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
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true }
    );
  });
}

/**
 * Stream chat completions from an OpenAI-compatible endpoint.
 * @param {LLMConfig} config
 * @param {ChatMessage[]} messages
 * @param {{ signal?: AbortSignal, onDelta: (text: string) => void }} options
 * @returns {Promise<string>}
 */
export async function streamChat(config, messages, options) {
  const { signal, onDelta } = options;
  const url = `${normalizeBaseURL(config.baseURL)}/chat/completions`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      stream: true,
      temperature: 0.6,
    }),
    signal,
  });

  if (!response.ok) {
    let detail = '';
    try {
      detail = await response.text();
    } catch {
      /* ignore */
    }
    throw new Error(
      `LLM request failed (${response.status})${detail ? `: ${detail.slice(0, 240)}` : ''}`
    );
  }

  if (!response.body) {
    throw new Error('LLM response has no body (streaming unsupported).');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let pending = '';
  let full = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    pending += decoder.decode(value, { stream: true });

    const lines = pending.split('\n');
    pending = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') continue;

      let json;
      try {
        json = JSON.parse(data);
      } catch {
        continue;
      }

      const delta = json?.choices?.[0]?.delta?.content;
      if (typeof delta === 'string' && delta.length) {
        full += delta;
        onDelta(delta);
      }
    }
  }

  return full;
}

/**
 * @param {AgentStage} stage
 * @param {string} prompt
 */
function thinkingScript(stage, prompt) {
  const tip = prompt.trim().slice(0, 48) || 'this idea';
  if (stage === 'planner') {
    return `Reading the brief for “${tip}”…\nScoping MVP screens, risks, and acceptance checks.`;
  }
  if (stage === 'coding') {
    return `Turning the plan into a compact HTML/JS scaffold…\nFocusing on structure, state, and empty states.`;
  }
  return `Validating readiness for “${tip}”…\nChecking coverage, gaps, and next iteration.`;
}

/**
 * @param {AgentStage} stage
 * @param {string} prompt
 * @returns {ChatMessage[]}
 */
function stageMessages(stage, prompt) {
  if (stage === 'planner') {
    return [
      {
        role: 'system',
        content:
          'You are the Planner agent in Atoms. Output a concise build plan in plain text: goal, steps, risks, and MVP scope. No markdown fences. This is the visible answer body (not hidden thoughts).',
      },
      {
        role: 'user',
        content: `User idea:\n${prompt}\n\nProduce the planning answer now.`,
      },
    ];
  }

  if (stage === 'coding') {
    return [
      {
        role: 'system',
        content:
          'You are the Coding agent in Atoms. Output a compact HTML+JS scaffold implementing the idea. Prefer a single self-contained snippet. No long prose.',
      },
      {
        role: 'user',
        content: `Build a starter implementation for:\n${prompt}`,
      },
    ];
  }

  return [
    {
      role: 'system',
      content:
        'You are the Validation agent in Atoms. Briefly check plan vs code readiness. Use short checklist lines starting with ✓ or ✗. Chinese or English is fine.',
    },
    {
      role: 'user',
      content: `Validate the build readiness for:\n${prompt}`,
    },
  ];
}

/**
 * @param {string} text
 * @param {(chunk: string) => void} onChunk
 * @param {AbortSignal} [signal]
 */
async function streamLocal(text, onChunk, signal) {
  const size = 20;
  for (let i = 0; i < text.length; i += size) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    onChunk(text.slice(i, i + size));
    await sleep(16, signal);
  }
}

/**
 * @param {GenerateRequest} request
 * @param {GenerateHandlers} handlers
 */
export async function runLlmGenerate(request, handlers) {
  const { onEvent, signal } = handlers;
  const llm = request.llm;
  if (!llm?.apiKey?.trim()) {
    throw new Error('API Key is required for LLM mode.');
  }
  if (!llm.baseURL?.trim()) {
    throw new Error('Base URL is required for LLM mode.');
  }
  if (!llm.model?.trim()) {
    throw new Error('Model is required for LLM mode.');
  }

  /** @type {AgentStage[]} */
  const pipeline = ['planner', 'coding', 'validate'];

  for (const stage of pipeline) {
    // 1) Thinking — overwrite stream (local brief thoughts)
    onEvent({ stage, kind: 'thinking', content: '', overwrite: true, phase: 'start' });
    let thinkBuf = '';
    await streamLocal(
      thinkingScript(stage, request.prompt),
      (chunk) => {
        thinkBuf += chunk;
        onEvent({
          stage,
          kind: 'thinking',
          content: thinkBuf,
          overwrite: true,
          phase: 'delta',
        });
      },
      signal
    );
    onEvent({
      stage,
      kind: 'thinking',
      content: thinkBuf,
      overwrite: true,
      phase: 'done',
    });

    // 2) Answer body — LLM stream
    onEvent({ stage, kind: 'answer', content: '', overwrite: false, phase: 'start' });
    let answerBuf = '';
    await streamChat(llm, stageMessages(stage, request.prompt), {
      signal,
      onDelta: (delta) => {
        answerBuf += delta;
        onEvent({
          stage,
          kind: 'answer',
          content: answerBuf,
          overwrite: false,
          phase: 'delta',
        });
      },
    });

    if (!answerBuf.trim()) {
      answerBuf = `(${stage}) model returned empty content.`;
      onEvent({
        stage,
        kind: 'answer',
        content: answerBuf,
        overwrite: false,
        phase: 'delta',
      });
    }

    onEvent({
      stage,
      kind: 'answer',
      content: answerBuf,
      overwrite: false,
      phase: 'done',
    });
  }
}
