const shapes = {
  settings:
    'M4 7h3m5 0h8M4 17h8m5 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',

  camera: 'M5 5h9q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 3-2Z M16 10l6-4v12l-6-4',
  sound: 'M3 9h4l5-4v14l-5-4H3Z M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3Z M16 10l5 5m-5 0 5-5',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2.3Q12 12.5 12 14M12 17h.01',
  hand: 'M6 13V7a1.6 1.6 0 1 1 3.2 0v4-7a1.6 1.6 0 1 1 3.2 0v7-6a1.6 1.6 0 1 1 3.2 0v7-4a1.6 1.6 0 1 1 3.2 0v7c0 8-8 9-12 5l-5-7q0-3 4 0Z',
  log: 'M3 4h18v16H3Z M6 9l3 3-3 3 M12 15h4',
  expand: 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  pluck: 'M2 12h2m3-6v12m5-15v18m5-15v12m3-6h2',
  pen: 'M4 15 16 3q1-1 2 0l3 3q1 1 0 2L9 20l-6 1Z M14 5l5 5',
  eraser: 'M3 13 14 2l8 8-10 10H8l-5-5q-1-1 0-2Z M7 9l9 7M10 20h12',
  undo: 'M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12h-3',
  reset: 'M3 4v6h6M3.5 10a9 9 0 1 1 1.5 8',
  trash: 'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15M10 10v7m4-7v7',
  close: 'M5 5l14 14M19 5 5 19',
};

export type IconName = keyof typeof shapes;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={shapes[name]} />
    </svg>
  );
}
