/**
 * Chat-style generation UI (Atoms / Q&A) with scrollable persistent history.
 * @typedef {import('../../api/types.js').TimelineEvent} TimelineEvent
 * @typedef {import('../../api/types.js').AgentStage} AgentStage
 * @typedef {import('../history.js').HistorySession} HistorySession
 * @typedef {import('../history.js').HistoryTurn} HistoryTurn
 */

import { createId } from '../history.js?v=chat-history-1';

const STAGE_LABELS = {
  planner: 'Planner',
  coding: 'Coding',
  validate: '校验',
};

/**
 * @typedef {Object} TypewriterTarget
 * @property {HTMLElement} el
 * @property {string} target
 * @property {string} shown
 * @property {boolean} active
 * @property {boolean} [mono]
 */

/**
 * @typedef {Object} AssistantTurn
 * @property {AgentStage} stage
 * @property {HTMLElement} root
 * @property {HTMLElement} thinkingWrap
 * @property {HTMLElement} thinkingBody
 * @property {HTMLElement} answerBody
 * @property {TypewriterTarget} thinking
 * @property {TypewriterTarget} answer
 */

export class TimelineView {
  /**
   * @param {{
   *   section: HTMLElement,
   *   thread: HTMLElement,
   *   pills: HTMLElement,
   * }} refs
   */
  constructor(refs) {
    this.refs = refs;
    /** @type {AssistantTurn | null} */
    this.current = null;
    /** @type {ReturnType<typeof setInterval> | 0} */
    this._timer = 0;
    /** @type {HistorySession | null} */
    this._activeSession = null;
    /** @type {((session: HistorySession) => void) | null} */
    this.onSessionUpdate = null;
  }

  /**
   * Restore past sessions into the thread (oldest → newest).
   * @param {HistorySession[]} sessions
   */
  loadHistory(sessions) {
    this.stopTypewriters();
    this.current = null;
    this._activeSession = null;
    const thread = this._thread();
    thread.innerHTML = '';

    for (const session of sessions) {
      this._appendDivider(session);
      this._appendUser(session.prompt, false);
      for (const turn of session.turns) {
        this._appendAssistantStatic(turn);
      }
    }

    if (sessions.length) {
      this.refs.section.classList.remove('is-hidden');
      requestAnimationFrame(() => this._scrollToBottom(false));
    }
  }

  /**
   * Start a new run: keep prior history, append this user prompt.
   * @param {string} prompt
   * @returns {HistorySession}
   */
  startRun(prompt) {
    this.stopTypewriters();
    this.current = null;
    this._resetPills();

    const session = {
      id: createId(),
      prompt,
      createdAt: Date.now(),
      turns: [],
    };
    this._activeSession = session;

    this._appendDivider(session);
    this._appendUser(prompt, true);
    this.refs.section.classList.remove('is-hidden');
    this._scrollToBottom(true);
    this._emitSession();
    return session;
  }

  show() {
    this.refs.section.classList.remove('is-hidden');
    this.refs.section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  clearAll() {
    this.stopTypewriters();
    this.current = null;
    this._activeSession = null;
    this._thread().innerHTML = '';
    this._resetPills();
    this.refs.section.classList.add('is-hidden');
  }

  /**
   * @returns {HistorySession | null}
   */
  getActiveSession() {
    return this._activeSession ? structuredClone(this._activeSession) : null;
  }

  /**
   * @param {TimelineEvent} event
   */
  handleEvent(event) {
    const isAnswer = isAnswerKind(event.kind);

    if (event.phase === 'start') {
      this._setPill(event.stage, 'active');
      if (event.kind === 'thinking') {
        this._beginTurn(event.stage);
        this._setTypewriter(this.current.thinking, '');
      } else if (isAnswer && this.current?.stage === event.stage) {
        this.current.answerBody.classList.remove('is-idle');
        this._setTypewriter(this.current.answer, '');
      } else if (isAnswer) {
        this._beginTurn(event.stage);
        this.current.thinkingWrap.classList.add('is-hidden');
        this.current.answerBody.classList.remove('is-idle');
        this._setTypewriter(this.current.answer, '');
      }
      return;
    }

    if (!this.current) this._beginTurn(event.stage);

    if (event.kind === 'thinking') {
      this._setTypewriter(this.current.thinking, event.content ?? '');
      this.current.thinkingWrap.classList.remove('is-hidden');
      this.current.thinkingWrap.classList.toggle('is-streaming', event.phase !== 'done');
    } else if (isAnswer) {
      this.current.answerBody.classList.remove('is-idle');
      this.current.answer.mono = event.stage === 'coding';
      this.current.answerBody.classList.toggle('is-code', event.stage === 'coding');
      this._setTypewriter(this.current.answer, event.content ?? '');
    }

    if (event.phase === 'done') {
      if (event.kind === 'thinking') {
        this.current.thinkingWrap.classList.remove('is-streaming');
        this.current.thinkingWrap.classList.add('is-complete');
        this._syncActiveTurn();
      }
      if (isAnswer) {
        this._setPill(event.stage, 'done');
        this._syncActiveTurn();
        this._emitSession();
      }
    }

    this._scrollToBottom(true);
  }

  /**
   * @param {AgentStage} stage
   */
  _beginTurn(stage) {
    if (this.current) {
      this.current.root.classList.remove('is-active');
      this._syncActiveTurn();
    }

    const root = document.createElement('article');
    root.className = 'chat-msg chat-msg-assistant is-active';
    root.dataset.stage = stage;
    root.innerHTML = `
      <div class="chat-role">
        <span class="chat-avatar" aria-hidden="true"></span>
        Atoms
        <span class="chat-stage-tag">${STAGE_LABELS[stage]}</span>
      </div>
      <div class="chat-bubble chat-bubble-assistant">
        <details class="thinking-block" open>
          <summary>
            <span class="thinking-summary-label">Thinking</span>
            <span class="thinking-status">streaming</span>
          </summary>
          <div class="thinking-body"></div>
        </details>
        <div class="answer-body is-idle"></div>
      </div>
    `;

    const thinkingWrap = /** @type {HTMLElement} */ (root.querySelector('.thinking-block'));
    const thinkingBody = /** @type {HTMLElement} */ (root.querySelector('.thinking-body'));
    const answerBody = /** @type {HTMLElement} */ (root.querySelector('.answer-body'));

    this._thread().appendChild(root);
    this.current = {
      stage,
      root,
      thinkingWrap,
      thinkingBody,
      answerBody,
      thinking: { el: thinkingBody, target: '', shown: '', active: false },
      answer: { el: answerBody, target: '', shown: '', active: false, mono: stage === 'coding' },
    };

    if (this._activeSession) {
      const existing = this._activeSession.turns.find((t) => t.stage === stage);
      if (!existing) {
        this._activeSession.turns.push({ stage, thinking: '', answer: '' });
      }
    }
  }

  _syncActiveTurn() {
    if (!this._activeSession || !this.current) return;
    const thinking = this.current.thinking.target || this.current.thinking.shown || '';
    const answer = this.current.answer.target || this.current.answer.shown || '';
    const idx = this._activeSession.turns.findIndex((t) => t.stage === this.current.stage);
    const turn = { stage: this.current.stage, thinking, answer };
    if (idx >= 0) this._activeSession.turns[idx] = turn;
    else this._activeSession.turns.push(turn);
  }

  _emitSession() {
    if (this._activeSession && this.onSessionUpdate) {
      this.onSessionUpdate(structuredClone(this._activeSession));
    }
  }

  /**
   * @param {HistorySession} session
   */
  _appendDivider(session) {
    const div = document.createElement('div');
    div.className = 'chat-divider';
    div.innerHTML = `<span>${formatTime(session.createdAt)}</span>`;
    this._thread().appendChild(div);
  }

  /**
   * @param {string} prompt
   * @param {boolean} animate
   */
  _appendUser(prompt, animate) {
    const user = document.createElement('article');
    user.className = `chat-msg chat-msg-user${animate ? '' : ' is-history'}`;
    user.innerHTML = `
      <div class="chat-role">You</div>
      <div class="chat-bubble">${escapeHtml(prompt)}</div>
    `;
    this._thread().appendChild(user);
  }

  /**
   * @param {HistoryTurn} turn
   */
  _appendAssistantStatic(turn) {
    const root = document.createElement('article');
    root.className = 'chat-msg chat-msg-assistant is-history';
    root.dataset.stage = turn.stage;
    const hasThinking = Boolean(turn.thinking?.trim());
    const isCode = turn.stage === 'coding';
    root.innerHTML = `
      <div class="chat-role">
        <span class="chat-avatar" aria-hidden="true"></span>
        Atoms
        <span class="chat-stage-tag">${STAGE_LABELS[turn.stage] || turn.stage}</span>
      </div>
      <div class="chat-bubble chat-bubble-assistant">
        ${
          hasThinking
            ? `<details class="thinking-block is-complete">
                <summary>
                  <span class="thinking-summary-label">Thinking</span>
                  <span class="thinking-status">done</span>
                </summary>
                <div class="thinking-body"></div>
              </details>`
            : ''
        }
        <div class="answer-body${isCode ? ' is-code' : ''}${turn.answer ? '' : ' is-idle'}"></div>
      </div>
    `;
    const thinkingBody = root.querySelector('.thinking-body');
    const answerBody = root.querySelector('.answer-body');
    if (thinkingBody) thinkingBody.textContent = turn.thinking;
    if (answerBody && turn.answer) answerBody.textContent = turn.answer;
    this._thread().appendChild(root);
  }

  _thread() {
    const thread = this.refs.thread;
    if (!thread) throw new Error('Chat thread element missing — hard-refresh the page.');
    return thread;
  }

  _resetPills() {
    this.refs.pills.querySelectorAll('[data-stage]').forEach((el) => {
      el.classList.remove('is-active', 'is-done');
    });
  }

  /**
   * @param {AgentStage} stage
   * @param {'active' | 'done'} state
   */
  _setPill(stage, state) {
    this.refs.pills.querySelectorAll('[data-stage]').forEach((el) => {
      const key = /** @type {HTMLElement} */ (el).dataset.stage;
      if (key === stage) {
        el.classList.toggle('is-active', state === 'active');
        if (state === 'done') {
          el.classList.remove('is-active');
          el.classList.add('is-done');
        }
      } else if (state === 'active') {
        el.classList.remove('is-active');
      }
    });
  }

  /**
   * @param {TypewriterTarget} slot
   * @param {string} content
   */
  _setTypewriter(slot, content) {
    if (!content.startsWith(slot.target) && !slot.target.startsWith(content)) {
      slot.shown = longestCommonPrefix(slot.shown, content);
    }
    slot.target = content;
    slot.active = true;
    const lag = Math.max(0, slot.target.length - slot.shown.length);
    this._advance(slot, lag > 80 ? 40 : lag > 24 ? 16 : lag > 0 ? 6 : 0);
    this._kick();
  }

  _kick() {
    if (this._timer) return;
    this._timer = setInterval(() => {
      if (!this.current) {
        this.stopTypewriters();
        return;
      }
      this._advance(this.current.thinking, 5);
      this._advance(this.current.answer, 5);
      const status = this.current.thinkingWrap.querySelector('.thinking-status');
      if (status) {
        status.textContent = this.current.thinking.active
          ? 'streaming'
          : this.current.thinkingWrap.classList.contains('is-complete')
            ? 'done'
            : '…';
      }
      if (!this.current.thinking.active && !this.current.answer.active) {
        this.stopTypewriters();
      }
      this._scrollToBottom(true);
    }, 20);
  }

  /**
   * @param {TypewriterTarget} slot
   * @param {number} chars
   */
  _advance(slot, chars) {
    if (!slot.active) return;

    if (slot.shown === slot.target) {
      slot.active = false;
      this._paint(slot, false);
      return;
    }

    if (!slot.target.startsWith(slot.shown)) {
      slot.shown = longestCommonPrefix(slot.shown, slot.target);
    }

    const nextLen = Math.min(slot.target.length, slot.shown.length + chars);
    slot.shown = slot.target.slice(0, nextLen);
    this._paint(slot, slot.shown !== slot.target);

    if (slot.shown === slot.target) {
      slot.active = false;
      this._paint(slot, false);
    }
  }

  /**
   * @param {TypewriterTarget} slot
   * @param {boolean} showCaret
   */
  _paint(slot, showCaret) {
    const text = slot.shown || '';
    if (!text) {
      slot.el.textContent = '';
      return;
    }
    slot.el.textContent = text;
    if (showCaret) {
      const caret = document.createElement('span');
      caret.className = 'caret';
      caret.setAttribute('aria-hidden', 'true');
      slot.el.appendChild(caret);
    }
  }

  /**
   * @param {boolean} [force]
   */
  _scrollToBottom(force = true) {
    const el = this.refs.thread;
    if (!force) {
      el.scrollTop = el.scrollHeight;
      return;
    }
    // Stick to bottom while streaming unless user scrolled up noticeably.
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distance < 120) {
      el.scrollTop = el.scrollHeight;
    }
  }

  stopTypewriters() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = 0;
    }
    if (this.current) {
      this.current.thinking.active = false;
      this.current.answer.active = false;
    }
  }

  flush() {
    if (!this.current) {
      this.stopTypewriters();
      this._emitSession();
      return;
    }
    this.current.thinking.shown = this.current.thinking.target;
    this.current.answer.shown = this.current.answer.target;
    this._paint(this.current.thinking, false);
    this._paint(this.current.answer, false);
    this.current.thinkingWrap.classList.remove('is-streaming');
    this.current.thinkingWrap.classList.add('is-complete');
    const status = this.current.thinkingWrap.querySelector('.thinking-status');
    if (status) status.textContent = 'done';
    this._syncActiveTurn();
    this.stopTypewriters();
    this._emitSession();
    this._scrollToBottom(true);
  }
}

/** @param {string} kind */
function isAnswerKind(kind) {
  return kind === 'answer' || kind === 'coding' || kind === 'result';
}

/**
 * @param {string} a
 * @param {string} b
 */
function longestCommonPrefix(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i < n && a[i] === b[i]) i += 1;
  return a.slice(0, i);
}

/** @param {string} value */
function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** @param {number} ts */
function formatTime(ts) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}
