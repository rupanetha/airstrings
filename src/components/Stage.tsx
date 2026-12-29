import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Dock } from './Dock';
import { Layout } from '../instrument/strings';
import {
  startSession,
  type Preferences,
  type Session,
  type StageView,
} from '../instrument/session';
import type { Camera } from '../useCamera';

const emptyView: StageView = {
  tool: 'play',
  log: [],
  hint: '',
  canUndo: false,
  canClear: false,
  timer: '',
  saving: false,
};

type StageProps = {
  session: Session | null;
  camera: Camera | null;
  manualLayout: Layout;
  preferences: Preferences;
  onError: () => void;
  onSession: (session: Session | null) => void;
};

export function Stage({
  session,
  camera,
  manualLayout,
  preferences,
  onError,
  onSession,
}: StageProps) {
  const video = useRef<HTMLVideoElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState(emptyView);
  const [message, setMessage] = useState('');
  const [initialPreferences] = useState(preferences);

  useLayoutEffect(() => {
    let timeout: number;

    const player = startSession({
      layout: camera ? new Layout() : manualLayout,
      camera,
      source: camera ? video.current! : sky.current!,
      canvas: canvas.current!,
      preferences: initialPreferences,
      update: setView,
      onCameraError: onError,
      notify(text) {
        setMessage(text);
        clearTimeout(timeout);
        timeout = window.setTimeout(() => setMessage(''), 2800);
      },
    });

    onSession(player);

    return () => {
      clearTimeout(timeout);
      player.dispose();
      onSession(null);
    };
  }, [camera, manualLayout, initialPreferences, onSession, onError]);
  
  useEffect(() => session?.setPreferences(preferences), [preferences, session]);

  return (
    <section id="stage" className="absolute inset-0 bg-[#090a15]" aria-label="Virtual strings">
      <div id="scene" className="absolute inset-0 isolate">
        {camera ? (
          <video
            ref={video}
            className="absolute inset-0 size-full -scale-x-100 object-cover"
            muted
            autoPlay
            playsInline
          />
        ) : (
          <canvas
            id="sky"
            ref={sky}
            className="absolute inset-0 size-full object-cover"
            width={1920}
            height={1080}
          />
        )}
        <canvas
          ref={canvas}
          id="play"
          className="absolute inset-0 size-full cursor-crosshair touch-none"
          aria-label="Drag across the strings to play or press number keys 1 to 9"
        />
      </div>
      {camera && (
        <div
          id="log"
          hidden={!preferences.showLog}
          className="pointer-events-none absolute right-(--edge) w-[min(235px,48%)] rounded-[14px] bg-[#080912ce] p-[14px] font-mono text-[12px] leading-normal font-medium"
        >
          <strong className="tracking-widest text-accent">STRING EVENTS</strong>
          <div className="mt-[7px] grid gap-1">
            {view.log.map(({ color, action, detail }, index) => (
              <span key={index} className="flex justify-between" style={{ color }}>
                {action}
                <b>{detail}</b>
              </span>
            ))}
          </div>
        </div>
      )}
      <Dock live={!!camera} view={view} session={session} />
      <div
        id="message"
        hidden={!message}
        className="prompt absolute top-[45%] left-1/2 -translate-x-1/2 bg-[#090912ec]"
        role="status"
      >
        {message}
      </div>
    </section>
  );
}
