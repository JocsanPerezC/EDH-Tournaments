// Prepara exactamente los dos recursos de audio que utiliza index.html.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const options = new Map();
for (let index = 0; index < args.length; index += 2) {
  const key = args[index];
  if (!['--click', '--music', '--out-dir'].includes(key) || !args[index + 1]) {
    throw new Error(
      'Uso: node prepare-audio.mjs [--click archivo] [--music archivo] [--out-dir carpeta]',
    );
  }
  options.set(key, args[index + 1]);
}

const launcher = process.env.HYPERFRAMES_CLI_ENTRY;
const bundledClick = launcher
  ? resolve(dirname(launcher), '../../media-use/audio/assets/sfx/click-soft.mp3')
  : undefined;
const click = options.has('--click') ? resolve(project, options.get('--click')) : bundledClick;
if (!click || !existsSync(click)) {
  throw new Error(
    'Indica --click con click-soft.mp3 de la biblioteca media-use, o ejecuta mediante el lanzador de la skill HyperFrames con --script.',
  );
}
const music = resolve(project, options.get('--music') ?? 'assets/bgm/track.mp3');
if (!existsSync(music))
  throw new Error('Primero recupera la música indicada en audio_request.json.');
const output = resolve(project, options.get('--out-dir') ?? 'assets');
if (!output.startsWith(project + sep))
  throw new Error('La carpeta de salida debe estar dentro de videos/demo.');
mkdirSync(join(output, 'bgm'), { recursive: true });
mkdirSync(join(output, 'sfx'), { recursive: true });

const filter =
  '[0:a]asplit=4[a][b][c][d];[a][b]acrossfade=d=1.2:c1=tri:c2=tri[ab];[ab][c]acrossfade=d=1.2:c1=tri:c2=tri[abc];[abc][d]acrossfade=d=1.2:c1=tri:c2=tri,atrim=0:90,asetpts=PTS-STARTPTS,loudnorm=I=-24:TP=-2:LRA=7,afade=t=in:d=1,afade=t=out:st=87.7:d=2.3[out]';
const result = spawnSync(
  process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    music,
    '-filter_complex',
    filter,
    '-map',
    '[out]',
    '-ar',
    '48000',
    '-c:a',
    'pcm_s16le',
    join(output, 'bgm/organizer-bed.wav'),
  ],
  { encoding: 'utf8', windowsHide: true },
);
if (result.error) throw result.error;
if (result.status !== 0) throw new Error(result.stderr || 'FFmpeg no pudo preparar la música.');
copyFileSync(click, join(output, 'sfx/ui-click.mp3'));
console.log('Audio preparado: bgm/organizer-bed.wav (90 s) y sfx/ui-click.mp3.');
