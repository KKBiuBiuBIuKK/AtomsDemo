/**
 * Atoms Demo — API contracts (JSDoc).
 * No real agent server; these types define the frontend backend layer.
 */

/**
 * @typedef {'mock' | 'llm'} GenerationMode
 */

/**
 * @typedef {Object} LLMConfig
 * @property {string} baseURL - OpenAI-compatible API root, e.g. https://api.openai.com/v1
 * @property {string} apiKey - Bearer token
 * @property {string} model - Model id, e.g. gpt-4o-mini
 */

/**
 * @typedef {Object} AppConfig
 * @property {GenerationMode} mode
 * @property {LLMConfig} llm
 */

/**
 * @typedef {'system' | 'user' | 'assistant'} ChatRole
 */

/**
 * @typedef {Object} ChatMessage
 * @property {ChatRole} role
 * @property {string} content
 */

/**
 * OpenAI-compatible chat completion request (non-exhaustive).
 * @typedef {Object} ChatCompletionRequest
 * @property {string} model
 * @property {ChatMessage[]} messages
 * @property {boolean} [stream]
 * @property {number} [temperature]
 * @property {number} [max_tokens]
 */

/**
 * OpenAI-compatible streaming chunk (delta shape).
 * @typedef {Object} ChatCompletionChunkDelta
 * @property {string} [content]
 * @property {ChatRole} [role]
 */

/**
 * @typedef {Object} ChatCompletionChunkChoice
 * @property {number} index
 * @property {ChatCompletionChunkDelta} delta
 * @property {string|null} [finish_reason]
 */

/**
 * @typedef {Object} ChatCompletionChunk
 * @property {string} id
 * @property {'chat.completion.chunk'} object
 * @property {ChatCompletionChunkChoice[]} choices
 */

/**
 * @typedef {'planner' | 'coding' | 'validate'} AgentStage
 */

/**
 * Chat-style event kinds: Thinking is overwrite-refreshed; answer is the main body.
 * `coding` / `result` are legacy aliases treated as answer by the UI.
 * @typedef {'thinking' | 'answer' | 'coding' | 'result'} TimelineKind
 */

/**
 * Event pushed during generation for the chat transcript UI.
 * @typedef {Object} TimelineEvent
 * @property {AgentStage} stage
 * @property {TimelineKind} kind
 * @property {string} content
 * @property {boolean} [overwrite] - Thinking text is overwritten when true
 * @property {'start' | 'delta' | 'done'} [phase]
 */

/**
 * @typedef {Object} GenerateRequest
 * @property {string} prompt
 * @property {GenerationMode} mode
 * @property {LLMConfig} [llm] - Required when mode === 'llm'
 * @property {string} [templateId]
 */

/**
 * @typedef {Object} GenerateHandlers
 * @property {(event: TimelineEvent) => void} onEvent
 * @property {AbortSignal} [signal]
 */

/**
 * Unified generate entry — implemented by api/generate.js
 * @callback GenerateFn
 * @param {GenerateRequest} request
 * @param {GenerateHandlers} handlers
 * @returns {Promise<void>}
 */

export {};
