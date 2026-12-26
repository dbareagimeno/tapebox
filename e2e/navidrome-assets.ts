import { execFile as execFileCb } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmod, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFile = promisify(execFileCb);

const NAVIDROME_VERSION = '0.66.0';

const SHA256_BY_PLATFORM = {
  darwin_arm64: '9b33af9570ada5767eb4f020f6bb1fec7bbda3c0c4970cc568463de0b558b304',
  linux_amd64: '97e01f314a3539e3a9d6d5872180a41a51aa1de027aa9ba336fb7bedd0a9d916',
} as const;

type PlatformKey = keyof typeof SHA256_BY_PLATFORM;

interface AlbumSpec {
  readonly album: string;
  readonly artist: string;
  readonly year: number;
  readonly genre: string;
  readonly tracks: number;
  readonly durationSec: number;
}

const ALBUMS: readonly AlbumSpec[] = [
  { album: 'Alpha', artist: 'Ada', year: 1995, genre: 'Rock', tracks: 4, durationSec: 6 },
  { album: 'Beta', artist: 'Ada', year: 2008, genre: 'Jazz', tracks: 3, durationSec: 40 },
  { album: 'Gamma', artist: 'Boris', year: 2015, genre: 'Rock', tracks: 3, durationSec: 40 },
];

export const TOTAL_SONGS = ALBUMS.reduce((sum, item) => sum + item.tracks, 0);

const CACHE_DIR = path.resolve(import.meta.dirname, '..', 'node_modules', '.cache', 'tapebox-e2e');

function getPlatformKey(): PlatformKey {
  if (process.platform === 'darwin' && process.arch === 'arm64') return 'darwin_arm64';
  if (process.platform === 'linux' && process.arch === 'x64') return 'linux_amd64';
  throw new Error(
    `Unsupported platform ${process.platform}/${process.arch}. Supported: darwin/arm64, linux/x64.`,
  );
}

async function fileExists(filePath: string): Promise<boolean> {
  return stat(filePath).then(
    () => true,
    () => false,
  );
}

export async function ensureNavidromeBinary(): Promise<string> {
  const platformKey = getPlatformKey();
  const installDir = path.join(CACHE_DIR, `navidrome-${NAVIDROME_VERSION}-${platformKey}`);
  const binaryPath = path.join(installDir, 'navidrome');
  if (await fileExists(binaryPath)) return binaryPath;

  await mkdir(CACHE_DIR, { recursive: true });
  const archiveName = `navidrome_${NAVIDROME_VERSION}_${platformKey}.tar.gz`;
  const url = `https://github.com/navidrome/navidrome/releases/download/v${NAVIDROME_VERSION}/${archiveName}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download Navidrome (${url}): HTTP ${response.status}`);
  }
  const archiveBytes = Buffer.from(await response.arrayBuffer());
  const actualSha = createHash('sha256').update(archiveBytes).digest('hex');
  const expectedSha = SHA256_BY_PLATFORM[platformKey];
  if (actualSha !== expectedSha) {
    throw new Error(`Navidrome SHA-256 mismatch: expected ${expectedSha}, got ${actualSha}`);
  }

  const stageDir = await mkdtemp(path.join(CACHE_DIR, 'navidrome-stage-'));
  const archivePath = path.join(stageDir, archiveName);
  const extractDir = path.join(stageDir, 'extract');
  try {
    await mkdir(extractDir, { recursive: true });
    await writeFile(archivePath, archiveBytes);
    await execFile('tar', ['-xzf', archivePath, '-C', extractDir]);
    const extractedBin = path.join(extractDir, 'navidrome');
    if (!(await fileExists(extractedBin))) {
      throw new Error(`Archive ${archiveName} did not contain a navidrome binary.`);
    }
    await chmod(extractedBin, 0o755);
    await rm(installDir, { recursive: true, force: true });
    await rename(extractDir, installDir);
  } finally {
    await rm(stageDir, { recursive: true, force: true });
  }
  return binaryPath;
}

function trackFilePath(musicDir: string, spec: AlbumSpec, trackNum: number): string {
  const padded = String(trackNum).padStart(2, '0');
  return path.join(musicDir, spec.artist, spec.album, `${padded} - ${spec.album} ${trackNum}.flac`);
}

async function generateTrack(outputPath: string, spec: AlbumSpec, trackNum: number): Promise<void> {
  await mkdir(path.dirname(outputPath), { recursive: true });
  await execFile('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    `anoisesrc=a=0.0005:r=44100:d=${spec.durationSec}`,
    '-ac',
    '2',
    '-ar',
    '44100',
    '-sample_fmt',
    's16',
    '-metadata',
    `title=${spec.album} ${trackNum}`,
    '-metadata',
    `album=${spec.album}`,
    '-metadata',
    `artist=${spec.artist}`,
    '-metadata',
    `album_artist=${spec.artist}`,
    '-metadata',
    `date=${spec.year}`,
    '-metadata',
    `genre=${spec.genre}`,
    '-metadata',
    `track=${trackNum}/${spec.tracks}`,
    '-c:a',
    'flac',
    outputPath,
  ]);
}

export async function ensureMusicLibrary(): Promise<string> {
  const musicDir = path.join(CACHE_DIR, 'music');
  const manifestPath = path.join(musicDir, '.manifest.sha256');
  const expectedHash = createHash('sha256')
    .update(
      JSON.stringify({ version: 1, audio: 'anoisesrc:0.0005:s16:44100:stereo', albums: ALBUMS }),
    )
    .digest('hex');
  const expectedPaths = ALBUMS.flatMap((spec) =>
    Array.from({ length: spec.tracks }, (_, i) => trackFilePath(musicDir, spec, i + 1)),
  );

  if (await fileExists(manifestPath)) {
    const savedHash = (await readFile(manifestPath, 'utf8')).trim();
    const allPresent = (await Promise.all(expectedPaths.map(fileExists))).every(Boolean);
    if (savedHash === expectedHash && allPresent) return musicDir;
  }

  await mkdir(CACHE_DIR, { recursive: true });
  const stageDir = await mkdtemp(path.join(CACHE_DIR, 'music-stage-'));
  try {
    const tasks = ALBUMS.flatMap((spec) =>
      Array.from({ length: spec.tracks }, (_, i) =>
        generateTrack(trackFilePath(stageDir, spec, i + 1), spec, i + 1),
      ),
    );
    await Promise.all(tasks);
    await writeFile(path.join(stageDir, '.manifest.sha256'), `${expectedHash}\n`, 'utf8');
    await rm(musicDir, { recursive: true, force: true });
    await rename(stageDir, musicDir);
  } catch (err) {
    await rm(stageDir, { recursive: true, force: true });
    throw err;
  }
  return musicDir;
}
