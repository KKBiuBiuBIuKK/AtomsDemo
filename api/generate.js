/**
 * Unified generate entry: dispatches to Mock or LLM by mode.
 * @typedef {import('./types.js').GenerateRequest} GenerateRequest
 * @typedef {import('./types.js').GenerateHandlers} GenerateHandlers
 */

import { runMockGenerate } from './mock.js?v=chat-ui-2';
import { runLlmGenerate } from './llm.js?v=chat-ui-2';

/**
 * @param {GenerateRequest} request
 * @param {GenerateHandlers} handlers
 * @returns {Promise<void>}
 */
export async function generate(request, handlers) {
  const prompt = request.prompt?.trim();
  if (!prompt) {
    throw new Error('Prompt is empty.');
  }

  if (request.mode === 'llm') {
    await runLlmGenerate({ ...request, prompt }, handlers);
    return;
  }

  await runMockGenerate({ ...request, prompt, mode: 'mock' }, handlers);
}
