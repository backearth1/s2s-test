import { logger } from '@lark-apaas/client-toolkit/logger';

import type {
  S2SReconnectAttemptDiagnostic,
  S2SReconnectAttemptOutcome,
} from '@shared/api.interface';

import type { S2SReferenceKind } from './types';

const TYPE_CONN_INIT = 1;
const TYPE_CONN_INIT_ACK = 2;
const TYPE_HANGUP = 5;
const TYPE_FORCE_HANGUP = 6;
const TYPE_INTERRUPT = 7;
const TYPE_ACTION = 9;
const TYPE_PROMPT_OPERATION = 11;
const TYPE_PROMPT_OPERATION_ACK = 12;
const TYPE_SWITCH_AVATAR = 16;
const TYPE_ERROR = 103;
const TYPE_INSTRUCTION_RESULT = 104;
const PROMPT_OPERATION_TIMEOUT_MS = 30_000;
const INITIAL_CONNECT_TIMEOUT_MS = 15_000;
const INIT_ACK_TIMEOUT_MS = 2_000;
const RECONNECT_CLOSE_CODE = 1006;
const RECONNECT_WINDOW_MS = 10_000;
const RECONNECT_CONNECT_TIMEOUT_MS = 2_000;
const RECONNECT_INIT_TIMEOUT_MS = 1_500;
const RECONNECT_INTERVAL_MS = 800;

interface ViduEnvelope {
  type: number;
  live_id: string;
  conn_id: string;
  seq_id: number;
  payload: Record<string, unknown>;
}

export interface ViduPromptOperationImage {
  image_uri?: string;
  image_id: string;
  kind?: S2SReferenceKind;
  user_text?: string;
}

export interface ViduPromptOperation {
  op_type: 'switch' | 'remove';
  images?: ViduPromptOperationImage[];
}

export interface ViduSwitchAvatarOperation {
  avatarId?: string;
  imageUri?: string;
  switchVideos: string[];
  switchOnReady?: boolean;
}

export type ViduSwitchAvatarEvent =
  | { stage: 'progress'; status: 'preparing' | 'running' }
  | { stage: 'finished' }
  | { stage: 'failed'; message: string };

export interface ViduDisconnectDiagnostics {
  code: number;
  reason: string;
  wasClean: boolean;
  disconnectedAt: string;
  online: boolean;
  visibility: string;
  connectedMs: number;
  lastMessageAgoMs: number | null;
  lastSendAgoMs: number | null;
}

export interface ViduReconnectEvent {
  diagnostics: ViduDisconnectDiagnostics;
  attempt: number;
  elapsedMs: number;
  windowMs: number;
}

interface ReconnectOpenResult {
  ok: boolean;
  reason: 'opened' | 'error' | 'close' | 'timeout';
  readyState: number;
  close?: CloseEvent;
}

interface PendingPromptOperation {
  resolve: () => void;
  reject: (error: Error) => void;
  timer: number;
}

export interface ViduSignalingHandlers {
  onClosed?: (detail: string) => void;
  onDisconnected?: (diagnostics: ViduDisconnectDiagnostics) => void;
  onReconnecting?: (event: ViduReconnectEvent) => void;
  onReconnectAttempt?: (attempt: S2SReconnectAttemptDiagnostic) => void;
  onReconnected?: (event: ViduReconnectEvent) => void;
  onWarning?: (message: string) => void;
  onSwitchAvatar?: (event: ViduSwitchAvatarEvent) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function createConnId(): string {
  return `web-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function visibilityLabel(visibility: string): string {
  if (visibility === 'visible') {
    return '前台';
  }
  if (visibility === 'hidden') {
    return '后台';
  }
  return visibility;
}

function agoLabel(ms: number | null): string {
  return ms === null ? '未知' : `${Math.round(ms)}ms 前`;
}

export function formatViduDisconnect(
  diagnostics: ViduDisconnectDiagnostics,
): string {
  return [
    `Vidu 信令已断开（code ${diagnostics.code}${
      diagnostics.wasClean ? '' : ' · 异常关闭'
    }）`,
    `网络${diagnostics.online ? '在线' : '离线'}`,
    `页面${visibilityLabel(diagnostics.visibility)}`,
    `已连接 ${Math.round(diagnostics.connectedMs / 1000)}s`,
    `上次收消息 ${agoLabel(diagnostics.lastMessageAgoMs)}`,
    `上次发送 ${agoLabel(diagnostics.lastSendAgoMs)}`,
  ].join(' · ');
}

export class ViduSignaling {
  private ws: WebSocket | null = null;
  private handshakeWs: WebSocket | null = null;
  private seq = 0;
  private connId: string;
  private ackWaiter: ((ack: { success: boolean; code: string }) => void) | null =
    null;
  private readonly pendingPromptOperations = new Map<
    number,
    PendingPromptOperation
  >();
  private closed = false;
  private initialized = false;
  private reconnectEnabled = true;
  private reconnecting = false;
  private reconnectToken = 0;
  private connectedAt = 0;
  private lastMessageAt = 0;
  private lastSendAt = 0;

  constructor(
    private readonly wsUrl: string,
    private readonly clientSecret: string,
    private readonly liveId: string,
    private readonly handlers: ViduSignalingHandlers = {},
  ) {
    this.connId = createConnId();
  }

  async connectAndInit(): Promise<void> {
    const connId = this.connId;
    const ws = this.openSocket(connId);
    await this.waitOpen(
      ws,
      INITIAL_CONNECT_TIMEOUT_MS,
      'Vidu 信令连接超时（15 秒）',
      'Vidu 信令连接失败，请检查 client_secret 与网络',
    );
    if (ws.readyState !== WebSocket.OPEN) {
      throw new Error('Vidu 信令连接已关闭');
    }
    this.ws = ws;
    this.attachSocketHandlers(ws);
    this.seq = 0;

    for (let attempt = 0; attempt < 15; attempt += 1) {
      this.seq += 1;
      const ack = await this.requestInit(ws, connId, this.seq);
      if (ack.success) {
        this.initialized = true;
        this.connectedAt = Date.now();
        return;
      }
      if (ack.code && ack.code !== 'NOT_READY' && ack.code !== 'ack_timeout') {
        throw new Error(`Vidu 会话未就绪：${ack.code}`);
      }
      await sleep(1500);
    }
    throw new Error('Vidu 会话多次重试仍未就绪');
  }

  sendAudio(chunk: Uint8Array): void {
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      throw new Error('Vidu 信令未连接');
    }
    const payload = new Uint8Array(chunk.length);
    payload.set(chunk);
    ws.send(payload.buffer);
    this.lastSendAt = Date.now();
  }

  sendAction(content: string): void {
    this.send(TYPE_ACTION, {
      text_msg: {
        msg_id: `act-${this.seq + 1}`,
        content,
        timestamp: Date.now(),
      },
    });
  }

  sendInterrupt(): void {
    this.send(TYPE_INTERRUPT, {});
  }

  sendSwitchAvatar(operation: ViduSwitchAvatarOperation): number {
    const payload: Record<string, unknown> = {
      switch_videos: operation.switchVideos,
    };
    if (operation.avatarId) {
      payload.avatar_id = operation.avatarId;
    }
    if (operation.imageUri) {
      payload.image_uri = operation.imageUri;
    }
    if (operation.switchOnReady !== undefined) {
      payload.switch_on_ready = operation.switchOnReady;
    }
    return this.send(TYPE_SWITCH_AVATAR, { switch_avatar: payload });
  }

  sendPromptOperation(operation: ViduPromptOperation): Promise<void> {
    return new Promise((resolve, reject) => {
      let seqId: number;
      try {
        seqId = this.send(TYPE_PROMPT_OPERATION, {
          prompt_operation: operation,
        });
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      const timer = window.setTimeout(() => {
        this.settlePromptOperation(seqId, new Error('参考图处理超时'));
      }, PROMPT_OPERATION_TIMEOUT_MS);
      this.pendingPromptOperations.set(seqId, { resolve, reject, timer });
    });
  }

  hangup(reason = 'client_hangup'): void {
    try {
      this.send(TYPE_HANGUP, { hangup: { hangup_reason: reason } });
    } catch {
      // 连接已断开时忽略
    }
  }

  close(): void {
    this.closed = true;
    this.reconnectToken += 1;
    this.failPendingPromptOperations('Vidu 信令已断开');
    this.failInitAck('closed');
    const sockets = [this.ws, this.handshakeWs];
    this.ws = null;
    this.handshakeWs = null;
    for (const ws of sockets) {
      if (!ws) {
        continue;
      }
      try {
        ws.close();
      } catch {
        // ignore
      }
    }
  }

  private openSocket(connId: string): WebSocket {
    const url = `${this.wsUrl}?conn_id=${encodeURIComponent(
      connId,
    )}&client_secret=${encodeURIComponent(this.clientSecret)}`;
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';
    return ws;
  }

  private waitOpen(
    ws: WebSocket,
    timeoutMs: number,
    timeoutMessage: string,
    errorMessage: string,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error?: Error): void => {
        if (settled) {
          return;
        }
        settled = true;
        window.clearTimeout(timer);
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      };
      const timer = window.setTimeout(() => {
        try {
          ws.close();
        } catch {
          // ignore
        }
        finish(new Error(timeoutMessage));
      }, timeoutMs);
      ws.onopen = () => finish();
      ws.onerror = () => finish(new Error(errorMessage));
      ws.onclose = () => finish(new Error(errorMessage));
    });
  }

  private waitSocketOpenDetailed(
    ws: WebSocket,
    timeoutMs: number,
  ): Promise<ReconnectOpenResult> {
    return new Promise((resolve) => {
      let settled = false;
      let sawError = false;
      let errorReadyState: number | undefined;
      const finish = (result: ReconnectOpenResult): void => {
        if (settled) {
          return;
        }
        settled = true;
        window.clearTimeout(timer);
        resolve(result);
      };
      const timer = window.setTimeout(() => {
        const readyState = errorReadyState ?? ws.readyState;
        try {
          ws.close();
        } catch {
          // ignore
        }
        finish({
          ok: false,
          reason: sawError ? 'error' : 'timeout',
          readyState,
        });
      }, timeoutMs);
      ws.onopen = () =>
        finish({ ok: true, reason: 'opened', readyState: ws.readyState });
      ws.onerror = () => {
        sawError = true;
        errorReadyState = ws.readyState;
      };
      ws.onclose = (event) =>
        finish({
          ok: false,
          reason: sawError ? 'error' : 'close',
          readyState: errorReadyState ?? ws.readyState,
          close: event,
        });
    });
  }

  private attachSocketHandlers(ws: WebSocket): void {
    ws.onmessage = (event) => {
      this.lastMessageAt = Date.now();
      this.handleMessage(event.data);
    };
    ws.onclose = (event) => this.handleSocketClosed(ws, event);
    ws.onerror = () => {
      this.handlers.onWarning?.('Vidu 信令连接异常');
    };
  }

  private handleSocketClosed(ws: WebSocket, event: CloseEvent): void {
    if (this.ws !== ws) {
      return;
    }
    this.ws = null;
    this.failInitAck('closed');
    this.failPendingPromptOperations('Vidu 信令已断开');
    if (this.closed) {
      return;
    }
    if (!this.initialized) {
      this.handlers.onClosed?.(`Vidu 信令已断开（code ${event.code}）`);
      return;
    }
    const diagnostics = this.buildDisconnectDiagnostics(event);
    if (
      event.code === RECONNECT_CLOSE_CODE &&
      this.reconnectEnabled &&
      !this.reconnecting
    ) {
      void this.runReconnect(diagnostics);
      return;
    }
    this.handlers.onClosed?.(`Vidu 信令已断开（code ${event.code}）`);
  }

  private buildDisconnectDiagnostics(
    event: CloseEvent,
  ): ViduDisconnectDiagnostics {
    const now = Date.now();
    return {
      code: event.code,
      reason: event.reason ?? '',
      wasClean: event.wasClean,
      disconnectedAt: new Date(now).toISOString(),
      online: typeof navigator === 'undefined' ? true : navigator.onLine,
      visibility:
        typeof document === 'undefined' ? 'unknown' : document.visibilityState,
      connectedMs: this.connectedAt ? Math.max(0, now - this.connectedAt) : 0,
      lastMessageAgoMs: this.lastMessageAt
        ? Math.max(0, now - this.lastMessageAt)
        : null,
      lastSendAgoMs: this.lastSendAt ? Math.max(0, now - this.lastSendAt) : null,
    };
  }

  private async runReconnect(
    diagnostics: ViduDisconnectDiagnostics,
  ): Promise<void> {
    this.reconnecting = true;
    const token = ++this.reconnectToken;
    const startedAt = Date.now();
    let attempts = 0;
    this.handlers.onDisconnected?.(diagnostics);

    while (
      !this.closed &&
      token === this.reconnectToken &&
      Date.now() - startedAt < RECONNECT_WINDOW_MS
    ) {
      attempts += 1;
      const beforeAttempt = Date.now();
      this.handlers.onReconnecting?.({
        diagnostics,
        attempt: attempts,
        elapsedMs: beforeAttempt - startedAt,
        windowMs: RECONNECT_WINDOW_MS,
      });
      const ok = await this.tryReconnect(
        createConnId(),
        startedAt + RECONNECT_WINDOW_MS,
        token,
        attempts,
      );
      if (this.closed || token !== this.reconnectToken) {
        return;
      }
      if (ok) {
        this.reconnecting = false;
        this.handlers.onReconnected?.({
          diagnostics,
          attempt: attempts,
          elapsedMs: Date.now() - startedAt,
          windowMs: RECONNECT_WINDOW_MS,
        });
        return;
      }
      const remaining = startedAt + RECONNECT_WINDOW_MS - Date.now();
      if (remaining <= 0) {
        break;
      }
      await sleep(Math.min(RECONNECT_INTERVAL_MS, remaining));
    }

    if (this.closed || token !== this.reconnectToken) {
      return;
    }
    this.reconnecting = false;
    this.handlers.onClosed?.(
      `Vidu 信令已断开（code ${diagnostics.code}），${Math.round(
        RECONNECT_WINDOW_MS / 1000,
      )} 秒内自动重连失败（${attempts} 次）`,
    );
  }

  private async tryReconnect(
    connId: string,
    deadline: number,
    token: number,
    attempt: number,
  ): Promise<boolean> {
    const startedAtMs = Date.now();
    const startedPerf = performance.now();
    const ws = this.openSocket(connId);
    this.handshakeWs = ws;
    let outcome: S2SReconnectAttemptOutcome = 'cancelled';
    let openElapsedMs: number | undefined;
    let closeCode: number | undefined;
    let closeReason: string | undefined;
    let wasClean: boolean | undefined;
    let readyState: number | undefined;
    let ackCode: string | undefined;
    const recordClose = (event: CloseEvent): void => {
      closeCode = event.code;
      closeReason = event.reason ?? '';
      wasClean = event.wasClean;
      readyState = ws.readyState;
    };
    try {
      const connectBudget = Math.max(
        300,
        Math.min(RECONNECT_CONNECT_TIMEOUT_MS, deadline - Date.now()),
      );
      const openResult = await this.waitSocketOpenDetailed(ws, connectBudget);
      if (!openResult.ok) {
        if (openResult.close) {
          recordClose(openResult.close);
        }
        readyState = openResult.readyState;
        outcome =
          openResult.reason === 'timeout'
            ? 'connect_timeout'
            : openResult.reason === 'error'
              ? 'connect_error'
              : 'connect_close';
        return false;
      }
      openElapsedMs = Math.round(performance.now() - startedPerf);
      if (this.closed || token !== this.reconnectToken) {
        outcome = 'cancelled';
        return false;
      }
      if (ws.readyState !== WebSocket.OPEN) {
        readyState = ws.readyState;
        outcome = 'connect_close';
        return false;
      }
      ws.onmessage = (event) => {
        this.lastMessageAt = Date.now();
        this.handleMessage(event.data);
      };
      ws.onclose = (event) => {
        recordClose(event);
        if (this.handshakeWs === ws) {
          this.failInitAck('closed');
        }
      };
      ws.onerror = () => {
        if (this.handshakeWs === ws) {
          this.failInitAck('closed');
        }
      };
      const initBudget = Math.max(
        300,
        Math.min(RECONNECT_INIT_TIMEOUT_MS, deadline - Date.now()),
      );
      const ack = await this.requestInit(ws, connId, 1, initBudget);
      if (!ack.success || this.closed || token !== this.reconnectToken) {
        ackCode = ack.code || undefined;
        if (ack.success) {
          outcome = 'cancelled';
        } else if (ack.code === 'ack_timeout') {
          outcome = 'conn_init_timeout';
        } else if (ack.code === 'closed' || ack.code === 'send_failed') {
          outcome = 'conn_init_closed';
        } else {
          outcome = 'conn_init_rejected';
        }
        try {
          ws.close();
        } catch {
          // ignore
        }
        return false;
      }
      this.connId = connId;
      this.seq = 1;
      this.ws = ws;
      this.attachSocketHandlers(ws);
      this.connectedAt = Date.now();
      outcome = 'conn_init_ack';
      return true;
    } catch {
      if (outcome === 'cancelled') {
        outcome =
          openElapsedMs === undefined ? 'connect_error' : 'conn_init_closed';
      }
      try {
        ws.close();
      } catch {
        // ignore
      }
      return false;
    } finally {
      if (this.handshakeWs === ws) {
        this.handshakeWs = null;
      }
      const diagnostic: S2SReconnectAttemptDiagnostic = {
        attempt,
        startedAt: new Date(startedAtMs).toISOString(),
        elapsedMs: Math.round(performance.now() - startedPerf),
        outcome,
        ...(openElapsedMs !== undefined ? { openElapsedMs } : {}),
        ...(closeCode !== undefined ? { closeCode } : {}),
        ...(closeReason ? { closeReason } : {}),
        ...(wasClean !== undefined ? { wasClean } : {}),
        ...(readyState !== undefined ? { readyState } : {}),
        ...(ackCode ? { ackCode } : {}),
        online: typeof navigator === 'undefined' ? true : navigator.onLine,
        visibility:
          typeof document === 'undefined' ? 'unknown' : document.visibilityState,
      };
      this.handlers.onReconnectAttempt?.(diagnostic);
    }
  }

  private requestInit(
    ws: WebSocket,
    connId: string,
    seqId: number,
    timeoutMs = INIT_ACK_TIMEOUT_MS,
  ): Promise<{ success: boolean; code: string }> {
    return new Promise((resolve) => {
      let timer = 0;
      const waiter = (ack: { success: boolean; code: string }): void => {
        window.clearTimeout(timer);
        if (this.ackWaiter === waiter) {
          this.ackWaiter = null;
        }
        resolve(ack);
      };
      this.ackWaiter = waiter;
      timer = window.setTimeout(() => {
        if (this.ackWaiter === waiter) {
          this.ackWaiter = null;
        }
        resolve({ success: false, code: 'ack_timeout' });
      }, timeoutMs);
      try {
        this.sendEnvelope(ws, connId, seqId, TYPE_CONN_INIT, {
          conn_init: { version: 1 },
        });
      } catch {
        window.clearTimeout(timer);
        if (this.ackWaiter === waiter) {
          this.ackWaiter = null;
        }
        resolve({ success: false, code: 'send_failed' });
      }
    });
  }

  private failInitAck(code: string): void {
    const waiter = this.ackWaiter;
    if (waiter) {
      this.ackWaiter = null;
      waiter({ success: false, code });
    }
  }

  private send(type: number, payload: Record<string, unknown>): number {
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      throw new Error('Vidu 信令未连接');
    }
    this.seq += 1;
    this.sendEnvelope(ws, this.connId, this.seq, type, payload);
    return this.seq;
  }

  private sendEnvelope(
    ws: WebSocket,
    connId: string,
    seqId: number,
    type: number,
    payload: Record<string, unknown>,
  ): void {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      throw new Error('Vidu 信令未连接');
    }
    const envelope: ViduEnvelope = {
      type,
      live_id: this.liveId,
      conn_id: connId,
      seq_id: seqId,
      payload,
    };
    ws.send(JSON.stringify(envelope));
    this.lastSendAt = Date.now();
  }

  private settlePromptOperation(seqId: number, error?: Error): void {
    const pending = this.pendingPromptOperations.get(seqId);
    if (!pending) {
      return;
    }
    window.clearTimeout(pending.timer);
    this.pendingPromptOperations.delete(seqId);
    if (error) {
      pending.reject(error);
    } else {
      pending.resolve();
    }
  }

  private failPendingPromptOperations(message: string): void {
    for (const seqId of [...this.pendingPromptOperations.keys()]) {
      this.settlePromptOperation(seqId, new Error(message));
    }
  }

  private handleMessage(raw: unknown): void {
    if (typeof raw !== 'string') {
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      return;
    }
    if (!isRecord(parsed)) {
      return;
    }
    const type = Number(parsed.type);
    const payload = isRecord(parsed.payload) ? parsed.payload : {};
    const seqId = Number(parsed.seq_id);
    const hasSeq = Number.isFinite(seqId) && seqId > 0;

    if (type === TYPE_CONN_INIT_ACK) {
      const ack = isRecord(payload.conn_init_ack) ? payload.conn_init_ack : {};
      this.ackWaiter?.({
        success: Boolean(ack.success),
        code: typeof ack.error_code === 'string' ? ack.error_code : '',
      });
      return;
    }
    if (type === TYPE_PROMPT_OPERATION_ACK) {
      if (!hasSeq) {
        return;
      }
      const ack = isRecord(payload.prompt_operation_ack)
        ? payload.prompt_operation_ack
        : {};
      const code = typeof ack.error_code === 'string' ? ack.error_code : '';
      const message = typeof ack.error_msg === 'string' ? ack.error_msg : '';
      if (!ack.success) {
        logger.warn(
          `Vidu type=12 参考图 ack 失败 · ${code || message || 'unknown'}`,
        );
        this.settlePromptOperation(
          seqId,
          new Error(message || code || '参考图操作失败'),
        );
      } else {
        logger.info(`Vidu type=12 参考图 ack 成功 · seq=${seqId}`);
      }
      return;
    }
    if (type === TYPE_INSTRUCTION_RESULT) {
      if (!hasSeq) {
        return;
      }
      const msg = isRecord(payload.msg) ? payload.msg : {};
      const source = typeof msg.source === 'string' ? msg.source : '';
      if (source === 'switch_avatar') {
        const status = typeof msg.status === 'string' ? msg.status : '';
        if (status === 'preparing' || status === 'running') {
          this.handlers.onSwitchAvatar?.({ stage: 'progress', status });
          return;
        }
        if (status && status !== 'finished') {
          return;
        }
        if (msg.success === true) {
          this.handlers.onSwitchAvatar?.({ stage: 'finished' });
        } else {
          const code = typeof msg.code === 'string' ? msg.code : '';
          const message = typeof msg.message === 'string' ? msg.message : '';
          this.handlers.onSwitchAvatar?.({
            stage: 'failed',
            message: message || code || '离线视频播放失败',
          });
        }
        return;
      }
      if (source !== 'prompt_operation') {
        return;
      }
      const status = typeof msg.status === 'string' ? msg.status : '';
      if (status && status !== 'finished') {
        return;
      }
      if (msg.success === true) {
        logger.info(`Vidu type=104 参考图完成 · seq=${seqId}`);
        this.settlePromptOperation(seqId);
      } else {
        const code = typeof msg.code === 'string' ? msg.code : '';
        const message = typeof msg.message === 'string' ? msg.message : '';
        logger.warn(
          `Vidu type=104 参考图失败 · ${message || code || 'unknown'}`,
        );
        this.settlePromptOperation(
          seqId,
          new Error(message || code || '参考图操作失败'),
        );
      }
      return;
    }
    if (type === TYPE_FORCE_HANGUP) {
      this.reconnectEnabled = false;
      this.handlers.onClosed?.('Vidu 服务端结束了这场会话');
      return;
    }
    if (type === TYPE_ERROR) {
      const error = isRecord(payload.error) ? payload.error : {};
      const message =
        typeof error.message === 'string' ? error.message : '未知错误';
      const source = typeof error.source === 'string' ? error.source : '';
      if (source === 'switch_avatar') {
        this.handlers.onSwitchAvatar?.({ stage: 'failed', message });
        return;
      }
      this.handlers.onWarning?.(`Vidu 操作失败：${message}`);
    }
  }
}
