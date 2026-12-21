import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const project = dirname(fileURLToPath(import.meta.url));
const capture = JSON.parse(readFileSync(join(project, 'assets/organizer/capture.json'), 'utf8'));
(function buildCapturedClips(project, capture) {
  const write = (path, text) => writeFileSync(join(project, path), text);
  const shots = (id, start = 0, end = capture.scenes[id].duration, suffix = '') => {
    const duration = +(end - start).toFixed(6),
      composition = 'capture-' + id + suffix;
    const frames = capture.scenes[id].frames.filter((f) => f.at >= start && f.at < end);
    const markup = frames
      .map(
        (f, i) =>
          `<div id="${composition}-${i}" class="clip screen-frame" data-start="${+(f.at - start).toFixed(6)}" data-duration="${+(Math.min(frames[i + 1]?.at ?? end, end) - f.at).toFixed(6)}" data-track-index="0" data-track-kind="graphics"><img class="capture" src="assets/organizer/${f.file}" alt="Interfaz real del organizador" /></div>`,
      )
      .join('\n');
    write(
      `compositions/${composition}.html`,
      `<template>\n<style>#root{position:absolute;inset:0;width:1440px;height:640px;overflow:hidden}</style><div id="root" data-composition-id="${composition}" data-duration="${duration}" data-width="1440" data-height="640">${markup}</div><script>const tl=gsap.timeline({paused:true});tl.to({},{duration:${duration}});window.__timelines=window.__timelines||{};window.__timelines["${composition}"]=tl;</script></template>\n`,
    );
  };
  for (const id of ['login', 'players', 'rounds', 'results', 'standings']) shots(id);
  for (const [suffix, a, b] of [
    ['-typing', 0, 4.6],
    ['-setup', 4.6, 9.33],
    ['-scroll', 9.33, 10],
    ['-confirm', 10, 16],
  ])
    shots('create', a, b, suffix);
  let approved = readFileSync(join(project, 'preview-crear/compositions/create.html'), 'utf8');
  for (const suffix of ['typing', 'setup', 'scroll', 'confirm'])
    approved = approved.replaceAll('capture-' + suffix, 'capture-create-' + suffix);
  approved = approved.replace(
    "tl.set('#cursor', { x: 1210, y: 510, scale: 1 }, 0);",
    "tl.set('#cursor', { x: 1210, y: 510, scale: 1 }, 0);\nif(targets.newTournament){cursorTo(targets.newTournament,.12,.4);focusOn(targets.newTournament,.12,.25);tl.to('#cursor',{autoAlpha:1,duration:.12},.12);press(.62);tl.to('#cursor',{autoAlpha:0,duration:.12},.72);tl.to('#focus',{opacity:0,duration:.15},.72);}",
  );
  approved = approved.replace(/(tl\.fromTo\(\s*'#browser',[\s\S]*?opacity:) 0,/, '$1 0.45,');
  write('compositions/create.html', approved);
  console.log('Secuencias reales generadas; se conserva el estilo aprobado de Crear torneo.');
})(project, capture);
