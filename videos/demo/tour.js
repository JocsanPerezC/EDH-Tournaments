// Cámara y foco sobre las capturas reales, sin redibujar controles.
window.makeTour = function ({ id, duration, hints, actions, resetAt, reveal }) {
  const tl = gsap.timeline({ paused: true });
  const select = (name) => '#' + id + '-' + name;
  const targets = window.ORGANIZER_CAPTURE.scenes[id].targets;
  const clamp = gsap.utils.clamp;
  tl.fromTo(select('heading'), { x: -30 }, { x: 0, duration: 0.65, ease: 'power4.out' }, 0);
  tl.fromTo(
    select('browser'),
    {
      x: id === 'players' ? -65 : 65,
      y: 35,
      scale: 0.975,
      rotationY: id === 'players' ? 2 : -2,
      rotationX: 1.5,
      opacity: 0.5,
      transformPerspective: 1800,
    },
    {
      x: 0,
      y: 0,
      scale: 1,
      rotationY: 0,
      rotationX: 0,
      opacity: 1,
      duration: 0.78,
      ease: 'back.out(1.08)',
    },
    0,
  );
  gsap.set(select('cursor'), { x: 1120, y: 490, autoAlpha: 0 });
  hints.forEach(([at], i) => {
    if (i) tl.to('#' + id + '-hint-' + (i - 1), { autoAlpha: 0, duration: 0.15 }, at);
    tl.fromTo(
      '#' + id + '-hint-' + i,
      { autoAlpha: 0, y: 7 },
      { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power3.out' },
      at + 0.1,
    );
  });
  actions.forEach(([key, at, scale, press]) => {
    const r = targets[key];
    if (!r) throw new Error('Falta el control capturado: ' + id + '.' + key);
    const x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    tl.to(
      select('camera'),
      {
        x: clamp(1440 * (1 - scale), 0, 720 - x * scale),
        y: clamp(640 * (1 - scale), 0, 320 - y * scale),
        scale,
        duration: 0.5,
        ease: 'power2.inOut',
      },
      at,
    );
    tl.to(
      select('focus'),
      {
        '--yt-hl-x': x + 'px',
        '--yt-hl-y': y + 'px',
        '--yt-hl-rx': Math.max(110, r.width * 1.12) + 'px',
        '--yt-hl-ry': Math.max(95, r.height * 2.5) + 'px',
        opacity: 1,
        duration: 0.32,
        ease: 'power2.inOut',
      },
      at,
    );
    tl.to(
      select('cursor'),
      { x: x - 4, y: y - 4, autoAlpha: 1, duration: 0.45, ease: 'power3.inOut' },
      at,
    );
    tl.to(select('cursor'), { scale: 0.82, duration: 0.09, ease: 'power2.in' }, press);
    tl.to(select('cursor'), { scale: 1, duration: 0.16, ease: 'power2.out' }, press + 0.09);
  });
  if (resetAt) {
    tl.to(select('camera'), { x: 0, y: 0, scale: 1, duration: 0.6, ease: 'power2.inOut' }, resetAt);
    tl.to(select('focus'), { opacity: 0, duration: 0.3 }, resetAt);
    tl.to(select('cursor'), { autoAlpha: 0, duration: 0.2 }, resetAt);
  }
  const last = actions.at(-1)?.[3] ?? 0;
  if (last) {
    const clear = Math.min(duration - 1.4, last + 0.6);
    tl.to(select('focus'), { opacity: 0, duration: 0.3 }, clear);
    tl.to(select('cursor'), { autoAlpha: 0, duration: 0.25 }, clear);
    tl.to(
      select('camera'),
      { x: 0, y: 0, scale: 1, duration: 0.6, ease: 'power2.inOut' },
      clear + 0.1,
    );
  }
  if (reveal) {
    for (let i = 0; i < 3; i++)
      tl.to(
        '#podium-cover-' + i,
        { autoAlpha: 0, duration: 0.45, ease: 'power2.out' },
        1.05 + i * 0.4,
      );
    for (let i = 0; i < 8; i++) {
      gsap.set('#row-cover-' + i, { autoAlpha: 0 });
      tl.set('#row-cover-' + i, { autoAlpha: 1 }, 5.5);
      tl.to('#row-cover-' + i, { autoAlpha: 0, duration: 0.3, ease: 'power2.out' }, 5.9 + i * 0.14);
    }
    // Confetti del Registry, determinista y limitado a los márgenes.
    for (let i = 0; i < 16; i++) {
      const side = i < 8 ? -1 : 1;
      tl.fromTo(
        '#confetti-' + i,
        { opacity: 0, x: 0, y: 0, rotation: 0 },
        {
          opacity: 0.8,
          x: side * (12 + (i % 4) * 9),
          y: -65 - (i % 5) * 15,
          rotation: 90 + i * 31,
          duration: 0.65,
          ease: 'power2.out',
        },
        2 + i * 0.018,
      );
      tl.to(
        '#confetti-' + i,
        {
          opacity: 0,
          y: 35 + (i % 4) * 14,
          rotation: 180 + i * 31,
          duration: 0.85,
          ease: 'power2.in',
        },
        2.65 + i * 0.018,
      );
    }
  }
  tl.to({}, { duration: 0.01 }, duration - 0.02);
  window.__timelines = window.__timelines || {};
  window.__timelines[id] = tl;
};
