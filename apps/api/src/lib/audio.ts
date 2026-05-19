import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — music-tempo has no types
import MusicTempo from 'music-tempo';

const PCM_SAMPLE_RATE = 22050;

/**
 * Decode an audio file to a mono Float32Array PCM buffer via ffmpeg.
 */
export function decodeToFloat32(filepath: string, sampleRate = PCM_SAMPLE_RATE): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', [
      '-hide_banner',
      '-loglevel', 'error',
      '-i', filepath,
      '-f', 'f32le',
      '-ac', '1',
      '-ar', String(sampleRate),
      'pipe:1',
    ]);

    const chunks: Buffer[] = [];
    ff.stdout.on('data', (c) => chunks.push(c));
    ff.stderr.on('data', (c) => process.stderr.write(c));
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg exited ${code}`));
      const buf = Buffer.concat(chunks);
      const view = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4));
      resolve(new Float32Array(view)); // copy out of pooled buffer
    });
  });
}

/**
 * Detect BPM using music-tempo on PCM samples.
 * Returns null if detection fails or audio too short.
 */
export async function detectBpm(filepath: string): Promise<number | null> {
  try {
    const samples = await decodeToFloat32(filepath, PCM_SAMPLE_RATE);
    if (samples.length < PCM_SAMPLE_RATE * 2) return null; // < 2s
    // music-tempo expects a regular Array
    const arr = Array.from(samples);
    const mt = new MusicTempo(arr);
    const bpm = Number(mt?.tempo);
    if (!Number.isFinite(bpm) || bpm < 40 || bpm > 240) return null;
    return Math.round(bpm);
  } catch (err) {
    console.error('detectBpm error:', (err as Error).message);
    return null;
  }
}

/**
 * Get audio duration (seconds) via ffprobe.
 */
export function getDuration(filepath: string): Promise<number | null> {
  return new Promise((resolve) => {
    const ff = spawn('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filepath,
    ]);
    let out = '';
    ff.stdout.on('data', (c) => (out += c.toString()));
    ff.on('close', () => {
      const v = parseFloat(out.trim());
      resolve(Number.isFinite(v) ? v : null);
    });
    ff.on('error', () => resolve(null));
  });
}

/**
 * Compute waveform peaks (downsampled) for visualisation.
 * Returns N pairs of [min, max] (default 1000 buckets).
 */
export async function computePeaks(
  filepath: string,
  buckets = 1000,
): Promise<Array<[number, number]>> {
  const samples = await decodeToFloat32(filepath, 8000);
  if (samples.length === 0) return [];
  const bucketSize = Math.max(1, Math.floor(samples.length / buckets));
  const peaks: Array<[number, number]> = [];
  for (let i = 0; i < buckets; i++) {
    const start = i * bucketSize;
    const end = Math.min(start + bucketSize, samples.length);
    let min = 1.0;
    let max = -1.0;
    for (let j = start; j < end; j++) {
      const v = samples[j]!;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    peaks.push([min, max]);
  }
  return peaks;
}

/**
 * Trim an audio file between startMs and endMs into a new file.
 * Returns the new filepath.
 */
export function trimAudio(
  inputPath: string,
  startMs: number,
  endMs: number,
  outputPath?: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const out = outputPath ?? trimDest(inputPath);
    const start = (startMs / 1000).toFixed(3);
    const duration = ((endMs - startMs) / 1000).toFixed(3);
    if (Number(duration) <= 0) return reject(new Error('duration <= 0'));

    fs.mkdirSync(path.dirname(out), { recursive: true });

    const ff = spawn('ffmpeg', [
      '-hide_banner',
      '-loglevel', 'error',
      '-y',
      '-i', inputPath,
      '-ss', start,
      '-t', duration,
      '-c', 'copy',
      out,
    ]);
    ff.stderr.on('data', (c) => process.stderr.write(c));
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg trim exited ${code}`));
      resolve(out);
    });
  });
}

function trimDest(input: string): string {
  const ext = path.extname(input);
  const base = path.basename(input, ext);
  return path.join(path.dirname(input), `${base}_trim_${Date.now()}${ext}`);
}
