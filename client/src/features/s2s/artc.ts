import type { AliRtcEngine as AliRtcEngineInstance } from 'aliyun-rtc-sdk';

import type { ViduSessionRtc } from '@shared/api.interface';

type AliRtcModule = typeof import('aliyun-rtc-sdk');

interface EngineClass {
  getInstance: () => AliRtcEngineInstance;
}

export interface ArtcSession {
  leave: () => void;
}

export interface ArtcHandlers {
  onVideoReady?: (width: number, height: number) => void;
  onError?: (message: string) => void;
  onUserOnline?: (uid: string) => void;
}

export async function joinArtc(
  rtc: ViduSessionRtc,
  video: HTMLVideoElement,
  handlers: ArtcHandlers = {},
): Promise<ArtcSession> {
  const mod: AliRtcModule = await import('aliyun-rtc-sdk');
  const EngineClass = mod.default as unknown as EngineClass;
  const engine = EngineClass.getInstance();
  const cameraTrack = mod.AliRtcVideoTrack.AliRtcVideoTrackCamera;

  let left = false;
  const seenUsers = new Set<string>();

  const bindView = (uid: string): void => {
    seenUsers.add(uid);
    try {
      engine.setRemoteViewConfig(video, uid, cameraTrack);
    } catch {
      // 视图绑定可能早于轨道就绪，稍后重试
    }
    video.play().catch(() => {
      // 需要用户手势，开始按钮已提供
    });
  };

  engine.on('remoteUserOnLineNotify', (uid: string) => {
    handlers.onUserOnline?.(uid);
    bindView(uid);
    window.setTimeout(() => bindView(uid), 1800);
  });

  engine.on('remoteTrackAvailableNotify', (uid: string, _audio, videoTrack) => {
    if (videoTrack) {
      bindView(uid);
      window.setTimeout(() => bindView(uid), 500);
    }
  });

  engine.setChannelProfile(mod.AliRtcSdkChannelProfile.AliRtcSdkInteractiveLive);
  await engine.setClientRole(mod.AliRtcSdkClientRole.AliRtcSdkLive);

  let lastWidth = 0;
  let lastHeight = 0;
  const poll = window.setInterval(() => {
    if (left) {
      return;
    }
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (width > 0 && height > 0 && (width !== lastWidth || height !== lastHeight)) {
      lastWidth = width;
      lastHeight = height;
      handlers.onVideoReady?.(width, height);
      return;
    }
    if (width === 0 && seenUsers.size > 0) {
      for (const uid of seenUsers) {
        bindView(uid);
      }
    }
  }, 1500);

  try {
    await engine.joinChannel(rtc.token, rtc.userId);
  } catch (error) {
    window.clearInterval(poll);
    left = true;
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`ARTC 入会失败：${message}`);
  }

  if (rtc.renderUid) {
    bindView(rtc.renderUid);
    window.setTimeout(() => bindView(rtc.renderUid), 1200);
    window.setTimeout(() => bindView(rtc.renderUid), 3000);
  }

  return {
    leave: () => {
      if (left) {
        return;
      }
      left = true;
      window.clearInterval(poll);
      try {
        engine.leaveChannel();
      } catch {
        // ignore
      }
      try {
        engine.destroy();
      } catch {
        // ignore
      }
    },
  };
}
