import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

import {
  ActionTestEngine,
  createInitialActionTestView,
  type ActionTestStartInput,
  type ActionTestTrigger,
  type ActionTestView,
} from '@client/src/features/s2s/action-test-engine';
import type { S2SReferenceImage } from '@client/src/features/s2s/types';
import type { S2SAction } from '@shared/api.interface';

export interface UseActionTestSessionResult {
  videoRef: RefObject<HTMLVideoElement | null>;
  view: ActionTestView;
  start: (input: ActionTestStartInput) => Promise<void>;
  stop: () => Promise<void>;
  setQueue: (actions: S2SAction[]) => void;
  setIntervalMs: (ms: number) => void;
  setAutoDispatch: (enabled: boolean) => void;
  dispatchNext: (trigger?: ActionTestTrigger) => boolean;
  dispatchAction: (actionId: string, trigger?: ActionTestTrigger) => boolean;
  dispatchCustomAction: (
    content: string,
    trigger?: ActionTestTrigger,
  ) => boolean;
  applyReferenceImages: (images: S2SReferenceImage[]) => Promise<boolean>;
}

export function useActionTestSession(): UseActionTestSessionResult {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const engineRef = useRef<ActionTestEngine | null>(null);
  const [view, setView] = useState<ActionTestView>(createInitialActionTestView);

  const start = useCallback(async (input: ActionTestStartInput) => {
    if (!videoRef.current) {
      throw new Error('视频容器未就绪');
    }
    engineRef.current?.dispose();
    const engine = new ActionTestEngine(videoRef.current, setView);
    engineRef.current = engine;
    await engine.start(input);
  }, []);

  const stop = useCallback(async () => {
    await engineRef.current?.stop();
  }, []);

  const setQueue = useCallback((actions: S2SAction[]) => {
    engineRef.current?.setQueue(actions);
  }, []);

  const setIntervalMs = useCallback((ms: number) => {
    engineRef.current?.setIntervalMs(ms);
  }, []);

  const setAutoDispatch = useCallback((enabled: boolean) => {
    engineRef.current?.setAutoDispatch(enabled);
  }, []);

  const dispatchNext = useCallback((trigger: ActionTestTrigger = 'manual') => {
    return engineRef.current?.dispatchNext(trigger) ?? false;
  }, []);

  const dispatchAction = useCallback(
    (actionId: string, trigger: ActionTestTrigger = 'manual') => {
      return engineRef.current?.dispatchAction(actionId, trigger) ?? false;
    },
    [],
  );

  const dispatchCustomAction = useCallback(
    (content: string, trigger: ActionTestTrigger = 'manual') => {
      return engineRef.current?.dispatchCustomAction(content, trigger) ?? false;
    },
    [],
  );

  const applyReferenceImages = useCallback(
    async (images: S2SReferenceImage[]) => {
      return engineRef.current?.applyReferenceImages(images) ?? false;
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
    setQueue,
    setIntervalMs,
    setAutoDispatch,
    dispatchNext,
    dispatchAction,
    dispatchCustomAction,
    applyReferenceImages,
  };
}
