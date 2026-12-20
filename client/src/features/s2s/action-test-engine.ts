import { logger } from '@lark-apaas/client-toolkit/logger';

import type { S2SAction, S2SViduModel } from '@shared/api.interface';
import { s2sApi } from '@client/src/api/s2s';

import { joinArtc, type ArtcSession } from './artc';
import {
  buildReferenceOperation,
  referenceKindSummary,
} from './reference-images';
import type { S2SReferenceImage } from './types';
import {
  formatViduDisconnect,
  ViduSignaling,
} from './vidu-signaling';

export type ActionTestPhase =
  | 'idle'
  | 'starting'
  | 'live'
  | 'ending'
  | 'ended'
  | 'error';

export type ActionTestTrigger = 'initial' | 'auto' | 'manual';
export type ActionTestLogKind = 'action' | 'reference';

export interface ActionTestLogEntry {
  id: string;
  kind: ActionTestLogKind;
  actionId: string;
  content: string;
  at: string;
  trigger?: ActionTestTrigger;
}

export interface ActionTestView {
  phase: ActionTestPhase;
  liveId: string;
  error: string;
  notice: string;
  videoReady: boolean;
  videoWidth: number;
  videoHeight: number;
  autoDispatch: boolean;
  intervalMs: number;
  currentActionId: string;
  currentActionContent: string;
  dispatchedCount: number;
  referenceBusy: boolean;
  log: ActionTestLogEntry[];
}

export interface ActionTestStartInput {
  avatarId: string;
  viduModel: S2SViduModel;
  queue: S2SAction[];
  intervalMs: number;
  autoDispatch: boolean;
  references?: S2SReferenceImage[];
}

const MIN_INTERVAL_MS = 1000;
const MAX_INTERVAL_MS = 120000;
const MAX_LOG_ENTRIES = 100;

function clampInterval(ms: number): number {
  if (!Number.isFinite(ms)) {
    return 5000;
  }
  return Math.min(MAX_INTERVAL_MS, Math.max(MIN_INTERVAL_MS, Math.round(ms)));
}

export const createInitialActionTestView = (): ActionTestView => ({
  phase: 'idle',
  liveId: '',
  error: '',
  notice: '',
  videoReady: false,
  videoWidth: 0,
  videoHeight: 0,
  autoDispatch: false,
  intervalMs: 5000,
  currentActionId: '',
  currentActionContent: '',
  dispatchedCount: 0,
  referenceBusy: false,
  log: [],
});

export class ActionTestEngine {
  private view: ActionTestView = createInitialActionTestView();
  private live = false;
  private starting = false;
  private vidu: ViduSignaling | null = null;
  private artc: ArtcSession | null = null;
  private queue: S2SAction[] = [];
  private cursor = 0;
  private autoDispatch = false;
  private intervalMs = 5000;
  private timer: number | null = null;
  private dispatchedCount = 0;
  private activeReferences: S2SReferenceImage[] = [];
  private referenceBusy = false;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly onUpdate: (view: ActionTestView) => void,
  ) {}

  getView(): ActionTestView {
    return this.view;
  }

  async start(input: ActionTestStartInput): Promise<void> {
    if (this.starting || this.live) {
      return;
    }
    this.starting = true;
    this.reset(input);
    this.patch({ phase: 'starting' });
    try {
      const response = await s2sApi.createAvatarLive({
        avatarId: input.avatarId,
        viduModel: input.viduModel,
      });
      this.patch({ liveId: response.liveId });

      const vidu = new ViduSignaling(
        response.vidu.wsUrl,
        response.vidu.clientSecret,
        response.vidu.liveId,
        {
          onClosed: (detail) => {
            if (this.live) {
              this.teardown('remote_closed');
              this.patch({
                phase: 'ended',
                error: detail,
                notice: detail,
                videoReady: false,
              });
            }
          },
          onDisconnected: (diagnostics) => {
            this.patch({
              notice: `${formatViduDisconnect(diagnostics)} · 自动重连中`,
            });
          },
          onReconnecting: (event) => {
            this.patch({
              notice: `Vidu 信令重连中 · 第 ${event.attempt} 次`,
            });
          },
          onReconnected: (event) => {
            this.patch({
              notice: `Vidu 信令已重连 · 第 ${event.attempt} 次 / ${event.elapsedMs}ms`,
            });
          },
          onWarning: (message) => {
            this.patch({ notice: message });
          },
        },
      );
      this.vidu = vidu;
      await vidu.connectAndInit();

      this.artc = await joinArtc(response.vidu.rtc, this.video, {
        onVideoReady: (width, height) => {
          this.patch({
            videoReady: true,
            videoWidth: width,
            videoHeight: height,
          });
        },
        onError: (message) => {
          this.patch({ notice: message });
        },
      });

      this.live = true;
      this.starting = false;
      this.patch({ phase: 'live', error: '', notice: '' });
      if (input.references && input.references.length > 0) {
        await this.performReferenceOperation(input.references);
      }
      if (this.live && this.autoDispatch && this.queue.length > 0) {
        this.dispatchNext('initial');
        this.scheduleNext();
      }
    } catch (error) {
      this.starting = false;
      const message =
        error instanceof Error ? error.message : 'Avatar Live 启动失败';
      this.teardown('start_error');
      this.patch({
        phase: 'error',
        error: message,
        videoReady: false,
      });
      throw new Error(message);
    }
  }

  async stop(): Promise<void> {
    if (this.view.phase === 'ending' || this.view.phase === 'ended') {
      return;
    }
    this.patch({ phase: 'ending' });
    this.teardown('user_end');
    this.patch({ phase: 'ended', videoReady: false });
  }

  setQueue(actions: S2SAction[]): void {
    this.queue = [...actions];
    if (this.cursor >= this.queue.length) {
      this.cursor = 0;
    }
    if (!this.live) {
      return;
    }
    if (this.queue.length === 0) {
      this.clearTimer();
      return;
    }
    if (this.autoDispatch && this.timer === null) {
      this.scheduleNext();
    }
  }

  setIntervalMs(ms: number): void {
    this.intervalMs = clampInterval(ms);
    this.patch({ intervalMs: this.intervalMs });
    if (this.live && this.autoDispatch) {
      this.scheduleNext();
    }
  }

  setAutoDispatch(enabled: boolean): void {
    this.autoDispatch = enabled;
    this.patch({ autoDispatch: enabled });
    if (!this.live) {
      return;
    }
    if (enabled) {
      if (this.queue.length > 0) {
        this.scheduleNext();
      }
    } else {
      this.clearTimer();
    }
  }

  async applyReferenceImages(images: S2SReferenceImage[]): Promise<boolean> {
    return this.performReferenceOperation(images);
  }

  dispatchNext(trigger: ActionTestTrigger = 'manual'): boolean {
    if (!this.live || !this.vidu || this.referenceBusy || this.queue.length === 0) {
      return false;
    }
    const action = this.queue[this.cursor % this.queue.length];
    const nextCursor = (this.cursor + 1) % this.queue.length;
    return this.sendAction(action, trigger, nextCursor);
  }

  dispatchAction(
    actionId: string,
    trigger: ActionTestTrigger = 'manual',
  ): boolean {
    if (!this.live || !this.vidu || this.referenceBusy) {
      return false;
    }
    const index = this.queue.findIndex((action) => action.id === actionId);
    if (index < 0) {
      return false;
    }
    const nextCursor = (index + 1) % this.queue.length;
    return this.sendAction(this.queue[index], trigger, nextCursor);
  }

  dispatchCustomAction(
    content: string,
    trigger: ActionTestTrigger = 'manual',
  ): boolean {
    if (!this.live || !this.vidu || this.referenceBusy) {
      return false;
    }
    const trimmed = content.trim();
    if (!trimmed) {
      return false;
    }
    return this.sendActionContent(trimmed, trigger, this.cursor, '');
  }

  private sendAction(
    action: S2SAction,
    trigger: ActionTestTrigger,
    nextCursor: number,
  ): boolean {
    return this.sendActionContent(
      action.content,
      trigger,
      nextCursor,
      action.id,
    );
  }

  private sendActionContent(
    content: string,
    trigger: ActionTestTrigger,
    nextCursor: number,
    actionId: string,
  ): boolean {
    const vidu = this.vidu;
    if (!vidu) {
      return false;
    }
    try {
      vidu.sendAction(content);
      this.cursor = nextCursor;
      this.dispatchedCount += 1;
      const entry: ActionTestLogEntry = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'action',
        actionId,
        content,
        at: new Date().toISOString(),
        trigger,
      };
      this.patch({
        currentActionId: actionId,
        currentActionContent: content,
        dispatchedCount: this.dispatchedCount,
        log: [entry, ...this.view.log].slice(0, MAX_LOG_ENTRIES),
      });
      if (trigger !== 'auto') {
        this.scheduleNext();
      }
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.warn('type9 下发失败', error);
      this.patch({ notice: `type9 下发失败：${message}` });
      return false;
    }
  }

  dispose(): void {
    if (this.live || this.starting || this.view.phase === 'starting') {
      this.teardown('page_unload');
    }
  }

  private reset(input: ActionTestStartInput): void {
    this.intervalMs = clampInterval(input.intervalMs);
    this.autoDispatch = input.autoDispatch;
    this.queue = [...input.queue];
    this.cursor = 0;
    this.dispatchedCount = 0;
    this.timer = null;
    this.vidu = null;
    this.artc = null;
    this.activeReferences = [];
    this.referenceBusy = false;
    this.view = {
      ...createInitialActionTestView(),
      intervalMs: this.intervalMs,
      autoDispatch: input.autoDispatch,
    };
  }

  private scheduleNext(): void {
    this.clearTimer();
    if (!this.live || !this.autoDispatch || this.queue.length === 0) {
      return;
    }
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.live || !this.autoDispatch) {
        return;
      }
      if (this.referenceBusy) {
        this.scheduleNext();
        return;
      }
      this.dispatchNext('auto');
      if (this.live && this.autoDispatch) {
        this.scheduleNext();
      }
    }, this.intervalMs);
  }

  private async performReferenceOperation(
    images: S2SReferenceImage[],
  ): Promise<boolean> {
    if (!this.live || !this.vidu || this.referenceBusy) {
      return false;
    }
    const operation = buildReferenceOperation(images, this.activeReferences);
    if (!operation) {
      return true;
    }
    this.referenceBusy = true;
    this.patch({ referenceBusy: true, notice: '' });
    try {
      await this.vidu.sendPromptOperation(operation);
      this.activeReferences = [...images];
      const content =
        images.length === 0
          ? '参考图已清空'
          : `参考图已生效 · ${referenceKindSummary(images)}`;
      this.pushReferenceLog(content);
      this.referenceBusy = false;
      this.patch({ referenceBusy: false });
      return true;
    } catch (error) {
      this.referenceBusy = false;
      const message = error instanceof Error ? error.message : String(error);
      logger.warn('参考图下发失败', error);
      this.pushReferenceLog(`参考图下发失败 · ${message}`);
      if (this.live) {
        this.patch({
          referenceBusy: false,
          notice: `参考图下发失败：${message}`,
        });
      } else {
        this.patch({ referenceBusy: false });
      }
      return false;
    }
  }

  private pushReferenceLog(content: string): void {
    const entry: ActionTestLogEntry = {
      id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'reference',
      actionId: '',
      content,
      at: new Date().toISOString(),
    };
    this.patch({ log: [entry, ...this.view.log].slice(0, MAX_LOG_ENTRIES) });
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private teardown(reason: string): void {
    this.live = false;
    this.clearTimer();
    try {
      this.vidu?.hangup(reason);
    } catch {
      // ignore
    }
    this.vidu?.close();
    this.vidu = null;
    this.artc?.leave();
    this.artc = null;
    this.video.pause();
  }

  private patch(partial: Partial<ActionTestView>): void {
    this.view = { ...this.view, ...partial };
    this.onUpdate({
      ...this.view,
      log: [...this.view.log],
    });
  }
}
