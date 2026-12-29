import { Icon } from './Icon';

type Props = {
  muted: boolean;
  onMute: () => void;
  onHelp: () => void;
  onExit?: () => void;
  onSettings?: () => void;
};

export function Header({ muted, onMute, onHelp, onExit, onSettings }: Props) {
  const soundLabel = muted ? 'Unmute' : 'Mute';
  
  return (
    <header className="pointer-events-none absolute z-10 flex items-center justify-between">
      {onExit ? (
        <button id="exit" onClick={onExit} aria-label="Back to start" title="Back to start">
          <Icon name="close" />
        </button>
      ) : (
        <svg
          viewBox="0 0 52 40"
          className="h-[39px] w-[49px] stroke-[3.2] compact:w-[41px]"
          aria-hidden="true"
        >
          <path d="M2 22C16 22 14 4 28 4S36 22 50 22M2 27C17 27 15 10 28 10S36 27 50 27M2 32C17 32 16 16 28 16S36 32 50 32M2 37C17 37 17 22 28 22S36 37 50 37" />
        </svg>
      )}
      <div className="flex items-center gap-2.5 compact:gap-2">
        <button id="mute" aria-label={soundLabel} title={soundLabel + ' (M)'} onClick={onMute}>
          <Icon name={muted ? 'mute' : 'sound'} />
        </button>
        <button
          id="help"
          title="How to play"
          aria-label="How to play"
          className={
            onExit
              ? ''
              : 'px-[19px] text-[14px] tracking-[-.2px] compact:px-[14px] short:px-0 [&_svg]:w-[18px]'
          }
          onClick={onHelp}
        >
          <Icon name="help" />
          {!onExit && <span className="short:hidden">How to play</span>}
        </button>
        {onSettings && (
          <button id="options" title="Settings" aria-label="Settings" onClick={onSettings}>
            <Icon name="settings" />
          </button>
        )}
      </div>
    </header>
  );
}
