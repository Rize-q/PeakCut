import "dotenv/config";
import { Worker, Job } from "bullmq";
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import fs from "fs";
import path from "path";
import os from "os";
import { analyzeAudio } from "./audio-analyzer";
import { calculateClipSegments, cutClip, getVideoDuration } from "./clip-cutter";

const connectionConfig = {
  host: process.env.REDIS_HOST || "localhost",
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
};

const s3Client = new S3Client({
  endpoint: process.env.LOCALSTACK_ENDPOINT || "http://localhost:4566",
  region: process.env.AWS_REGION || "ap-southeast-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "test",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "test",
  },
  forcePathStyle: true,
});

// Helper: download file dari S3, simpan ke folder temporary di disk
async function downloadFromS3(key: string, localPath: string) {
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: key,
  });
  const response = await s3Client.send(command);
  const bodyStream = response.Body as NodeJS.ReadableStream;

  return new Promise<void>((resolve, reject) => {
    const writeStream = fs.createWriteStream(localPath);
    bodyStream.pipe(writeStream);
    writeStream.on("finish", resolve);
    writeStream.on("error", reject);
  });
}

// Helper: upload file klip hasil potongan ke S3, folder clips/
async function uploadToS3(localPath: string, key: string) {
  const fileBuffer = fs.readFileSync(localPath);
  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: key,
    Body: fileBuffer,
    ContentType: "video/mp4",
  });
  await s3Client.send(command);
}

async function processVideo(job: Job) {
  const { videoKey, sensitivity } = job.data;
  console.log(`\n[Job ${job.id}] Mulai proses video: ${videoKey}`);
  console.log(`[Job ${job.id}] Sensitivitas: ${sensitivity}`);

  // Buat folder temporary khusus untuk job ini
  const tempDir = path.join(os.tmpdir(), `peakcut-${job.id}`);
  fs.mkdirSync(tempDir, { recursive: true });
  const localVideoPath = path.join(tempDir, "source.mp4");

  try {
    // STEP 1: Download video dari S3
    await job.updateProgress(10);
    console.log(`[Job ${job.id}] Mengunduh video dari S3...`);
    await downloadFromS3(videoKey, localVideoPath);

    // STEP 2: Cek durasi video
    await job.updateProgress(25);
    const videoDuration = await getVideoDuration(localVideoPath);
    console.log(`[Job ${job.id}] Durasi video: ${videoDuration.toFixed(1)} detik`);

    // STEP 3: Analisis audio, cari momen "ramai"
    await job.updateProgress(40);
    console.log(`[Job ${job.id}] Menganalisis audio (deteksi desibel)...`);
    const loudMoments = await analyzeAudio(localVideoPath, sensitivity);
    console.log(`[Job ${job.id}] Ditemukan ${loudMoments.length} momen ramai`);

    if (loudMoments.length === 0) {
      console.log(`[Job ${job.id}] Tidak ada momen ramai terdeteksi, selesai tanpa klip.`);
      return { status: "completed", clipsCreated: 0 };
    }

    // STEP 4: Hitung segmen klip 30 detik dari tiap momen ramai
    const segments = calculateClipSegments(loudMoments, videoDuration);

    // STEP 5: Potong & upload tiap klip
    await job.updateProgress(60);
    const uploadedClips: string[] = [];

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      const clipFileName = `clip-${i + 1}.mp4`;
      const localClipPath = path.join(tempDir, clipFileName);

      console.log(
        `[Job ${job.id}] Memotong klip ${i + 1}/${segments.length} (${segment.start.toFixed(
          1
        )}s - ${segment.end.toFixed(1)}s)...`
      );
      await cutClip(localVideoPath, localClipPath, segment);

      const clipKey = `clips/${job.id}-${clipFileName}`;
      await uploadToS3(localClipPath, clipKey);
      uploadedClips.push(clipKey);

      // Update progress bertahap sesuai jumlah klip yang selesai
      const progressPerClip = 30 / segments.length;
      await job.updateProgress(60 + progressPerClip * (i + 1));
    }

    await job.updateProgress(100);
    console.log(`[Job ${job.id}] ✅ Selesai, ${uploadedClips.length} klip diupload`);

    return { status: "completed", clipsCreated: uploadedClips.length, clips: uploadedClips };
  } finally {
    // Bersihkan folder temporary, apapun hasilnya (sukses/gagal)
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

const worker = new Worker("video-processing", processVideo, {
  connection: connectionConfig,
  concurrency: 1,
});

worker.on("completed", (job) => {
  console.log(`✅ Job ${job.id} berhasil diselesaikan`);
});

worker.on("failed", (job, err) => {
  console.error(`❌ Job ${job?.id} gagal:`, err.message);
});

console.log("🚀 Worker PeakCut siap menerima job...");