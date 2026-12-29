import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import type { Preferences } from '../instrument/session';

type DialogProps = { id: string; title: string; children: ReactNode; onClose: () => void };

function Dialog({ id, title, children, onClose }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      id={id}
      ref={ref}
      aria-labelledby={id + '-title'}
      onCancel={onClose}
      className="m-auto max-h-[90dvh] w-[min(92vw,456px)] overscroll-contain rounded-[28px] border border-line bg-[#16161f] p-8 text-white backdrop:bg-[#03030aba] backdrop:backdrop-blur-[12px] compact:p-6"
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom
        )
          onClose();
      }}
    >
      <button
        className="close absolute top-4 right-4 bg-[#ffffff0b]"
        aria-label="Close"
        onClick={onClose}
      >
        <Icon name="close" />
      </button>
      <h2
        id={id + '-title'}
        className="mr-11 mb-[18px] text-[30px] leading-[1.15] font-[550] tracking-[-.06em]"
      >
        {title}
      </h2>
      {children}
    </dialog>
  );
}

function Step({
  title,
  illustration,
  children,
}: {
  title: string;
  illustration: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="my-[23px] flex items-center gap-[19px] compact:gap-[13px]">
      {illustration}
      <div>
        <h3 className="mb-[3px] text-[18px] font-bold tracking-[-.035em]">{title}</h3>
        <p>{children}</p>
      </div>
    </div>
  );
}

function CameraGuide() {
  return (
    <>
      <p>Face your camera and keep both hands in view.</p>
      <Step
        title="Pinch & pull"
        illustration={
          <svg className="diagram stroke-accent" viewBox="0 0 80 54" aria-hidden>
            <path d="M8 27H72M22 20L13 27L22 34M58 20L67 27L58 34" />
            <circle cx="32" cy="27" r="4" />
            <circle cx="48" cy="27" r="4" />
          </svg>
        }
      >
        Bring your hands close. Pinch thumb and index finger on both hands, pull apart, then release
        to place the string.
      </Step>
      <Step
        title="Strum"
        illustration={
          <svg className="diagram stroke-[#71e7ef]" viewBox="0 0 80 54" aria-hidden>
            <path d="M6 30Q25 29 41 20T74 24M6 30Q36 40 74 24M40 5V47L33 39M40 47L47 39" />
            <circle cx="40" cy="26" r="4" />
          </svg>
        }
      >
        Swipe your index finger across a string. Shorter strings play higher notes.
      </Step>
      <Step
        title="Grab & clear"
        illustration={
          <svg className="diagram stroke-[#ffad93]" viewBox="0 0 80 54" aria-hidden>
            <path d="M6 8L40 25L74 8M6 26L40 25L74 26M40 25V49L33 42M40 49L47 42" />
            <circle cx="40" cy="25" r="8" />
          </svg>
        }
      >
        Show an open palm, make a fist, then pull straight down about a hand’s length. Open your
        hand early to cancel.
      </Step>
      <p className="flex items-center gap-2 text-[14px] [&_svg]:w-4">
        <Icon name="lock" />
        Camera video stays on your device.
      </p>
    </>
  );
}

export function Guide({ manual, onClose }: { manual: boolean; onClose: () => void }) {
  return (
    <Dialog id="guide" title="How to play" onClose={onClose}>
      {manual ? (
        <div className="[&_svg]:size-[30px] [&_svg]:text-accent">
          <Step title="Play" illustration={<Icon name="pluck" />}>
            Tap a string or drag across several. You can also use the number keys 1–9.
          </Step>
          <Step title="Draw" illustration={<Icon name="pen" />}>
            Drag to create a string. Shorter strings play higher notes.
          </Step>
          <Step title="Erase" illustration={<Icon name="eraser" />}>
            Tap a string to remove it, or use the bin to clear them all.
          </Step>
        </div>
      ) : (
        <CameraGuide />
      )}
      <button className="done primary mt-6 h-[50px] w-full text-[16px]" onClick={onClose}>
        Got it
      </button>
    </Dialog>
  );
}

type SettingsProps = {
  live: boolean;
  volume: number;
  preferences: Preferences;
  onVolume: (value: number) => void;
  onToggle: (key: keyof Preferences) => void;
  onFullscreen: () => void;
  onReset: () => void;
  onClose: () => void;
};

export function Settings({
  live,
  volume,
  preferences,
  onVolume,
  onToggle,
  onFullscreen,
  onReset,
  onClose,
}: SettingsProps) {
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement));

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  
  return (
    <Dialog id="settings" title="Settings" onClose={onClose}>
      <label htmlFor="volume" className="setting">
        <Icon name="sound" />
        Volume
        <input
          id="volume"
          className="ml-auto h-11 w-1/2 accent-accent"
          aria-label="Volume"
          type="range"
          min={0}
          max={100}
          value={volume}
          onChange={(event) => onVolume(event.target.valueAsNumber)}
        />
      </label>
      {live && (
        <>
          <button
            id="hands"
            className="setting"
            aria-pressed={preferences.showHands}
            onClick={() => onToggle('showHands')}
          >
            <Icon name="hand" />
            Hand tracking overlay
          </button>
          <button
            id="logToggle"
            className="setting"
            aria-pressed={preferences.showLog}
            onClick={() => onToggle('showLog')}
          >
            <Icon name="log" />
            Note history
          </button>
        </>
      )}
      <button id="reset" className="setting" onClick={onReset}>
        <Icon name="reset" />
        Load starter strings
      </button>
      {document.fullscreenEnabled && (
        <button id="expand" className="setting" onClick={onFullscreen}>
          <Icon name="expand" />
          {fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        </button>
      )}
      <p className="mt-3">
        Record saves your performance and instrument sound without microphone audio.
      </p>
    </Dialog>
  );
}
