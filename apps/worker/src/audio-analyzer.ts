import ffmpeg from "fluent-ffmpeg";

export interface LoudMoment {
  start: number; // detik
  end: number; // detik
}

// Mapping sensitivity ke threshold desibel
const SENSITIVITY_MAP: Record<string, number> = {
  low: -20,
  medium: -26,
  high: -32,
};

export function analyzeAudio(
  filePath: string,
  sensitivity: string
): Promise<LoudMoment[]> {
  return new Promise((resolve, reject) => {
    const noiseThreshold = SENSITIVITY_MAP[sensitivity] || SENSITIVITY_MAP.medium;

    // silencedetect butuh minimal durasi diam (d=0.5 detik) supaya
    // tidak menganggap jeda sepersekian detik sebagai "silence" beneran
    const silenceStarts: number[] = [];
    const silenceEnds: number[] = [];

    ffmpeg(filePath)
      .audioFilters(`silencedetect=noise=${noiseThreshold}dB:d=0.5`)
      .format("null")
      .output("-")
      .on("stderr", (line: string) => {
        // FFmpeg menulis hasil analisis ke stderr, contoh baris:
        // "[silencedetect @ 0x...] silence_start: 12.345"
        // "[silencedetect @ 0x...] silence_end: 15.678 | silence_duration: 3.333"
        const startMatch = line.match(/silence_start:\s*([\d.]+)/);
        const endMatch = line.match(/silence_end:\s*([\d.]+)/);

        if (startMatch) silenceStarts.push(parseFloat(startMatch[1]));
        if (endMatch) silenceEnds.push(parseFloat(endMatch[1]));
      })
      .on("end", () => {
        const rawMoments: LoudMoment[] = [];

        for (let i = 0; i < silenceEnds.length; i++) {
          const loudStart = silenceEnds[i];
          const loudEnd = silenceStarts[i + 1];

          if (loudEnd !== undefined && loudEnd > loudStart) {
            rawMoments.push({ start: loudStart, end: loudEnd });
          }
        }

        // 1. Gabungkan momen yang jaraknya berdekatan (gap < 2 detik)
        const MERGE_GAP = 2;
        const merged: LoudMoment[] = [];
        for (const moment of rawMoments) {
          const last = merged[merged.length - 1];
          if (last && moment.start - last.end < MERGE_GAP) {
            last.end = moment.end; // perpanjang momen sebelumnya
          } else {
            merged.push({ ...moment });
          }
        }

        // 2. Saring momen yang terlalu pendek (< 1 detik, kemungkinan noise)
        const MIN_DURATION = 1;
        const filtered = merged.filter(
          (m) => m.end - m.start >= MIN_DURATION
        );

        // 3. Urutkan dari yang durasinya PALING PANJANG (paling signifikan),
        // batasi maksimal 15 klip supaya tidak membanjiri output
        const MAX_MOMENTS = 15;
        const topMoments = filtered
          .sort((a, b) => b.end - b.start - (a.end - a.start))
          .slice(0, MAX_MOMENTS);

        // Urutkan lagi berdasarkan waktu (kronologis) untuk penamaan klip yang rapi
        topMoments.sort((a, b) => a.start - b.start);

        resolve(topMoments);
      })
      .on("error", (err) => {
        reject(err);
      })
      .run();
  });
}