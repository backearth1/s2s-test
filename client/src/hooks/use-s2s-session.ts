import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

import { S2SSessionEngine } from '@client/src/features/s2s/engine';
import {
  createInitialView,
  type S2SReferenceImage,
  type S2SSessionView,
  type S2SStartInput,
} from '@client/src/features/s2s/types';

export interface UseS2SSessionResult {
  videoRef: RefObject<HTMLVideoElement | null>;
  view: S2SSessionView;
  start: (input: S2SStartInput) => Promise<void>;
  stop: () => Promise<void>;
  toggleMic: () => boolean;
  toggleCamera: () => Promise<boolean>;
  interrupt: () => Promise<void>;
  askText: (text: string) => boolean;
  sendActionTest: (text: string) => boolean;
  applyReferenceImages: (images: S2SReferenceImage[]) => Promise<boolean>;
}

export function useS2SSession(): UseS2SSessionResult {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const engineRef = useRef<S2SSessionEngine | null>(null);
  const [view, setView] = useState<S2SSessionView>(createInitialView());

  const start = useCallback(async (input: S2SStartInput) => {
    if (!videoRef.current) {
      throw new Error('视频容器未就绪');
    }
    engineRef.current?.dispose();
    const engine = new S2SSessionEngine(videoRef.current, setView);
    engineRef.current = engine;
    await engine.start(input);
  }, []);

  const stop = useCallback(async () => {
    await engineRef.current?.stop('user_end');
  }, []);

  const toggleMic = useCallback(() => {
    return engineRef.current?.toggleMic() ?? false;
  }, []);

  const toggleCamera = useCallback(async () => {
    if (!engineRef.current) {
      return false;
    }
    return engineRef.current.toggleCamera();
  }, []);

  const interrupt = useCallback(async () => {
    await engineRef.current?.interrupt();
  }, []);

  const askText = useCallback((text: string) => {
    return engineRef.current?.askText(text) ?? false;
  }, []);

  const sendActionTest = useCallback((text: string) => {
    return engineRef.current?.sendActionTest(text) ?? false;
  }, []);

  const applyReferenceImages = useCallback(
    async (images: S2SReferenceImage[]) => {
      if (!engineRef.current) {
        return false;
      }
      return engineRef.current.applyReferenceImages(images);
    },
    [],
  );

  useEffect(() => {
    const handleUnload = (): void => {
      engineRef.current?.dispose();
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  return {
    videoRef,
    view,
    start,
    stop,
    toggleMic,
    toggleCamera,
    interrupt,
    askText,
    sendActionTest,
    applyReferenceImages,
  };
}
