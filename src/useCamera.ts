import { useCallback, useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';

export type Camera = { stream: MediaStream; detector: HandLandmarker };

async function loadDetector() {
  // Load the prebuilt module from the same location as its WASM files.
  const url = new URL('./vision_bundle.mjs', document.baseURI).href;
  const { FilesetResolver, HandLandmarker }: typeof import('@mediapipe/tasks-vision') =
    await import(/* @vite-ignore */ url);
  const files = await FilesetResolver.forVisionTasks(new URL('./wasm', document.baseURI).href);
  return HandLandmarker.createFromOptions(files, {
    baseOptions: {
      modelAssetPath: new URL('./hand_landmarker.task', document.baseURI).href,
      delegate: 'CPU',
    },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.52,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

function stopTracks(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

export function useCamera() {
  const [camera, setCamera] = useState<Camera | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const stream = useRef<MediaStream | null>(null);
  const detector = useRef<Promise<HandLandmarker> | null>(null);
  const pending = useRef<AbortController | null>(null);

  const stop = useCallback((error = '') => {
    pending.current?.abort();
    stopTracks(stream.current);
    stream.current = null;
    setCamera(null);
    setLoading(false);
    setStatus(error);
  }, []);

  async function start() {
    if (!window.isSecureContext) {
      setStatus('Camera access needs HTTPS or localhost. You can play without a camera here.');
      return;
    }
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    setStatus('Allow camera access to begin. Video stays on your device.');

    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
      });

      // The permission dialog can outlive the screen that opened it.
      if (request.signal.aborted) {
        stopTracks(media);
        return;
      }

      stream.current = media;
      media.getVideoTracks()[0].addEventListener('ended', () => stop(), { signal: request.signal });
      setStatus('Starting hand tracking…');
      detector.current ??= loadDetector().catch((error) => {
        detector.current = null;
        throw error;
      });

      const model = await detector.current;
      if (request.signal.aborted) return;
      setCamera({ stream: media, detector: model });
      setLoading(false);
      setStatus('');
    } catch (error) {
      if (request.signal.aborted) return;

      if (stream.current) stop('Hand tracking could not start. Reload to retry.');
      else if (error instanceof DOMException && error.name === 'NotAllowedError')
        stop('Allow camera access in your browser, then try again.');
      else stop('No camera available. Try again or play without camera.');
    }
  }

  useEffect(() => {
    const leave = () => stop();
    window.addEventListener('pagehide', leave);

    return () => {
      window.removeEventListener('pagehide', leave);
      pending.current?.abort();
      stopTracks(stream.current);

      detector.current?.then(
        (model) => model.close(),
        () => {},
      );
    };
  }, [stop]);
  
  return { camera, loading, status, start, stop };
}
