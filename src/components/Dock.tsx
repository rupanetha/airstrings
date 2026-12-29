import { Icon } from './Icon';
import type { Session, StageView } from '../instrument/session';

const tools = [
  { id: 'play', icon: 'pluck', label: 'Play', key: 'P' },
  { id: 'draw', icon: 'pen', label: 'Draw', key: 'D' },
  { id: 'erase', icon: 'eraser', label: 'Erase', key: 'E' },
] as const;

const canRecord = !!window.MediaRecorder && 'captureStream' in HTMLCanvasElement.prototype;

type Props = { live: boolean; view: StageView; session: Session | null };

export function Dock({ live, view, session }: Props) {
  const recording = !!view.timer;
  return (
    <div className="bottom pointer-events-none grid justify-items-center gap-[14px] short:gap-[5px]">
      <div
        id="hint"
        role="status"
        className="prompt bg-[#0a0912d9] transition-opacity duration-200"
        style={{ opacity: view.hint ? 1 : 0 }}
      >
        {view.hint}
      </div>
      <div className="dock pointer-events-auto flex items-center gap-[7px] rounded-[48px] border border-line bg-[#0d0d17dc] p-[6px] shadow-[0_4px_30px_#0002] backdrop-blur-[18px] compact:gap-[5px] tiny:gap-px">
        {!live && (
          <div
            id="tools"
            role="group"
            aria-label="Tools"
            className="flex items-center gap-[6px] border-r border-line pr-[9px] compact:gap-[5px] tiny:gap-px tiny:pr-[3px]"
          >
            {tools.map(({ id, icon, label, key }) => (
              <button
                key={id}
                data-tool={id}
                className="px-4 aria-pressed:bg-white aria-pressed:text-[#15151f] compact:px-0"
                aria-label={label}
                title={label + ' (' + key + ')'}
                aria-pressed={view.tool === id}
                onClick={() => session?.select(id)}
              >
                <Icon name={icon} />
                <span className="compact:hidden">{label}</span>
              </button>
            ))}
          </div>
        )}
        <button
          id="undo"
          title="Undo (⌘Z)"
          aria-label="Undo"
          disabled={!view.canUndo}
          onClick={() => session?.undo()}
        >
          <Icon name="undo" />
        </button>
        <button
          id="clear"
          title="Clear strings (C)"
          aria-label="Clear strings"
          disabled={!view.canClear}
          onClick={() => session?.clear()}
        >
          <Icon name="trash" />
        </button>
        {canRecord && (
          <button
            id="record"
            className="bg-[#ffffff16] px-[17px] text-[14px] aria-pressed:bg-[#a52541] aria-pressed:font-mono aria-pressed:font-medium"
            title={recording ? 'Stop and save recording' : 'Record with instrument sound'}
            aria-label={recording ? 'Stop and save recording' : 'Record performance'}
            aria-pressed={recording}
            disabled={view.saving}
            onClick={() => session?.toggleRecording()}
          >
            <span>{view.timer || 'Record'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
