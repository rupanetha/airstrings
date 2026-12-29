import { useLayoutEffect, useRef } from 'react';
import { welcome } from '../instrument/welcome';
import { Icon } from './Icon';

type Props = {
  loading: boolean;
  status: string;
  onCamera: () => void;
  onManual: () => void;
};

export function Welcome({ loading, status, onCamera, onManual }: Props) {
  const waves = useRef<HTMLCanvasElement>(null);
  
  useLayoutEffect(() => welcome(waves.current!), []);

  return (
    <section id="intro" aria-label="Welcome" className="absolute inset-0 text-center">
      <canvas ref={waves} id="waves" className="size-full touch-pan-y" aria-hidden="true" />
      <div className="centered pointer-events-none top-[26%] compact:top-[28%] short:top-1/4">
        <h1 className="pr-[.065em] text-[min(11.5vw,16vh,178px)] leading-[1.1] font-medium tracking-[-.065em] compact:text-[min(19.5vw,13vh)] short:text-[15vh]">
          Airstrings
        </h1>
        <p className="mt-[clamp(10px,2vh,22px)] text-[clamp(17px,1.55vw,24px)] font-normal tracking-[-.032em] text-[#d1cfdf] compact:mt-[13px] compact:text-[clamp(15px,4.25vw,19px)] tiny:text-[14px] short:mt-1 short:text-[15px]">
          Play music with your hands in midair.
        </p>
      </div>
      <div className="centered top-[79.5%] flex flex-col items-center gap-[9px] compact:top-[79%] short:top-[81%] short:gap-0">
        <button
          id="camera"
          className="primary h-16 w-[232px] gap-[13px] text-[18px] compact:h-[58px] compact:w-[210px] compact:text-[17px] short:h-[46px] short:w-[185px] short:text-[16px]"
          onClick={onCamera}
        >
          {loading ? (
            <span
              aria-hidden
              className="size-[21px] animate-spin rounded-full border-2 border-[#26243142] border-t-[#221d31]"
            />
          ) : (
            <Icon name="camera" />
          )}
          <span>{loading ? 'Cancel' : 'Start camera'}</span>
        </button>
        <button
          id="manual"
          className="px-4 font-[450] tracking-[-.015em] text-muted hover:text-white short:text-[13px]"
          onClick={onManual}
        >
          Play without camera
        </button>
      </div>
      <div
        id="status"
        hidden={!status}
        className="centered prompt top-[55%] bg-[#0b0b14ed] short:top-1/2"
        role="status"
      >
        {status}
      </div>
    </section>
  );
}
