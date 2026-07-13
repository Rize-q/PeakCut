import ffmpeg from "fluent-ffmpeg";
import { LoudMoment } from "./audio-analyzer";

const CLIP_DURATION = 30; // target durasi klip: 30 detik (sesuai spesifikasi awal)
const PADDING = 5; // tambahan detik sebelum momen ramai dimulai, biar tidak "kepotong" mendadak

export interface ClipSegment {
  start: number;
  end: number;
}

// Ubah tiap loud moment jadi segmen klip 30 detik,
// dipusatkan di sekitar momen ramai tersebut
export function calculateClipSegments(
  loudMoments: LoudMoment[],
  videoDuration: number
): ClipSegment[] {
  const rawSegments = loudMoments.map((moment) => {
    const center = (moment.start + moment.end) / 2;
    let clipStart = center - CLIP_DURATION / 2 - PADDING;
    let clipEnd = clipStart + CLIP_DURATION;

    if (clipStart < 0) {
      clipStart = 0;
      clipEnd = CLIP_DURATION;
    }
    if (clipEnd > videoDuration) {
      clipEnd = videoDuration;
      clipStart = Math.max(0, clipEnd - CLIP_DURATION);
    }

    return { start: clipStart, end: clipEnd };
  });

  // Hapus segmen yang tumpang tindih dengan segmen sebelumnya
  const deduped: ClipSegment[] = [];
  for (const segment of rawSegments) {
    const last = deduped[deduped.length - 1];
    if (last && segment.start < last.end) {
      continue; // lewati, karena bertumpuk dengan klip sebelumnya
    }
    deduped.push(segment);
  }

  return deduped;
}

// Potong video sesuai segmen, simpan ke outputPath
export function cutClip(
  inputPath: string,
  outputPath: string,
  segment: ClipSegment
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .setStartTime(segment.start)
      .setDuration(segment.end - segment.start)
      .output(outputPath)
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .run();
  });
}

// Ambil durasi total video (dibutuhkan untuk batasi clipEnd)
export function getVideoDuration(filePath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) return reject(err);
      resolve(metadata.format.duration || 0);
    });
  });
}