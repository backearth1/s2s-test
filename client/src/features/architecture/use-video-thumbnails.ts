import { logger } from '@lark-apaas/client-toolkit/logger';
import { useEffect, useState } from 'react';

const THUMB_WIDTH = 160;
const THUMB_HEIGHT = 100;
const CAPTURE_TIMEOUT_MS = 8000;

function captureVideoThumbnail(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    let settled = false;
    let timer = 0;

    const cleanup = (): void => {
      window.clearTimeout(timer);
      video.removeEventListener('loadeddata', handleLoaded);
      video.removeEventListener('seeked', handleSeeked);
      video.removeEventListener('error', handleError);
      video.removeAttribute('src');
      video.load();
      video.remove();
    };

    const finish = (value: string | null): void => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      resolve(value);
    };

    const draw = (): void => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = THUMB_WIDTH;
        canvas.height = THUMB_HEIGHT;
        const context = canvas.getContext('2d');
        if (!context) {
          finish(null);
          return;
        }
        context.fillStyle = '#111814';
        context.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);
        const videoWidth = video.videoWidth || 9;
        const videoHeight = video.videoHeight || 16;
        const scale = Math.min(
          THUMB_WIDTH / videoWidth,
          THUMB_HEIGHT / videoHeight,
        );
        const drawWidth = videoWidth * scale;
        const drawHeight = videoHeight * scale;
        context.drawImage(
          video,
          (THUMB_WIDTH - drawWidth) / 2,
          (THUMB_HEIGHT - drawHeight) / 2,
          drawWidth,
          drawHeight,
        );
        finish(canvas.toDataURL('image/jpeg', 0.72));
      } catch (error) {
        logger.warn('视频缩略图生成失败', error);
        finish(null);
      }
    };

    const handleSeeked = (): void => {
      draw();
    };

    const handleLoaded = (): void => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const target = duration > 0 ? Math.min(0.1, duration / 2) : 0;
      try {
        video.currentTime = target;
      } catch {
        draw();
      }
    };

    const handleError = (): void => {
      finish(null);
    };

    timer = window.setTimeout(() => finish(null), CAPTURE_TIMEOUT_MS);
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.style.position = 'fixed';
    video.style.left = '-9999px';
    video.style.top = '0';
    video.style.width = '1px';
    video.style.height = '1px';
    video.style.opacity = '0';
    video.addEventListener('loadeddata', handleLoaded);
    video.addEventListener('seeked', handleSeeked);
    video.addEventListener('error', handleError);
    video.src = url;
    document.body.appendChild(video);
    video.load();
  });
}

export function useVideoThumbnails(
  videoUrls: string[],
): Record<string, string> {
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const urlsKey = videoUrls.join('|');

  useEffect(() => {
    let cancelled = false;
    const urls = urlsKey ? urlsKey.split('|') : [];
    if (urls.length === 0) {
      setThumbnails({});
      return;
    }
    void Promise.all(
      urls.map(async (url: string) => ({
        url,
        dataUrl: await captureVideoThumbnail(url),
      })),
    ).then(
      (results: { url: string; dataUrl: string | null }[]) => {
        if (cancelled) {
          return;
        }
        const next: Record<string, string> = {};
        results.forEach(({ url, dataUrl }: { url: string; dataUrl: string | null }) => {
          if (dataUrl) {
            next[url] = dataUrl;
          }
        });
        setThumbnails(next);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [urlsKey]);

  return thumbnails;
}
