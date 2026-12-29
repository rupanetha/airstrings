import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { Welcome } from './components/Welcome';
import { Guide, Settings } from './components/Dialogs';
import { Stage } from './components/Stage';
import { enable, setVolume } from './instrument/audio';
import { Layout } from './instrument/strings';
import type { Preferences, Session } from './instrument/session';
import { useCamera } from './useCamera';

export default function App() {
  const { camera, loading, status, start, stop } = useCamera();
  const [manual, setManual] = useState(false);
  const [manualLayout] = useState(() => new Layout(true));
  const [preferences, setPreferences] = useState<Preferences>({ showHands: true, showLog: false });
  const [dialog, setDialog] = useState<'help' | 'settings' | null>(null);
  const [volume, changeVolume] = useState(68);
  const lastVolume = useRef(volume);
  const [session, setSession] = useState<Session | null>(null);
  const playing = manual || !!camera;

  const onError = useCallback(
    () => stop('Tracking stopped. Try starting the camera again.'),
    [stop],
  );

  function adjustVolume(value: number) {
    if (value) lastVolume.current = value;
    changeVolume(value);
    setVolume(value / 100);
  }

  function toggleMute() {
    adjustVolume(volume ? 0 : lastVolume.current);
  }

  function toggle(key: keyof Preferences) {
    setPreferences((previous) => ({ ...previous, [key]: !previous[key] }));
  }

  function home() {
    setDialog(null);
    setManual(false);
    stop();
  }

  async function fullscreen() {
    try {
      if (!document.fullscreenEnabled) throw new Error();
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      session?.notify('Fullscreen is unavailable in this browser.');
    }
    setDialog(null);
  }

  useEffect(() => {
    session?.pauseTracking(!!dialog);
  }, [dialog, session]);

  return (
    <>
      <main
        className={
          'relative isolate h-dvh overflow-hidden ' + (manual ? 'manual' : camera ? 'live' : '')
        }
      >
        <Header
          muted={!volume}
          onMute={toggleMute}
          onHelp={() => setDialog('help')}
          onExit={playing ? home : undefined}
          onSettings={playing ? () => setDialog('settings') : undefined}
        />
        {playing ? (
          <Stage
            camera={camera}
            manualLayout={manualLayout}
            preferences={preferences}
            session={session}
            onSession={setSession}
            onError={onError}
          />
        ) : (
          <Welcome
            loading={loading}
            status={status}
            onCamera={() => {
              if (loading) stop();
              else {
                enable();
                void start();
              }
            }}
            onManual={() => {
              enable();
              stop();
              setManual(true);
            }}
          />
        )}
      </main>
      {dialog === 'help' && <Guide manual={manual} onClose={() => setDialog(null)} />}
      {dialog === 'settings' && (
        <Settings
          live={!!camera}
          preferences={preferences}
          volume={volume}
          onVolume={adjustVolume}
          onToggle={toggle}
          onFullscreen={fullscreen}
          onClose={() => setDialog(null)}
          onReset={() => {
            session?.reset();
            setDialog(null);
          }}
        />
      )}
    </>
  );
}
