import { NextResponse } from "next/server";
import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { s3Client } from "@/lib/aws-config";

// Quota buatan sendiri untuk simulasi (10 GB dalam bytes)
const QUOTA_BYTES = 10 * 1024 * 1024 * 1024;

export async function GET() {
  try {
    const command = new ListObjectsV2Command({
      Bucket: process.env.S3_BUCKET_NAME,
    });

    const response = await s3Client.send(command);
    const objects = response.Contents || [];

    let rawTotal = 0;
    let clipsTotal = 0;
    let otherTotal = 0;

    for (const obj of objects) {
      const size = obj.Size || 0;
      if (obj.Key?.startsWith("raw/")) {
        rawTotal += size;
      } else if (obj.Key?.startsWith("clips/")) {
        clipsTotal += size;
      } else {
        otherTotal += size;
      }
    }

    const totalUsed = rawTotal + clipsTotal + otherTotal;
    const percentUsed = (totalUsed / QUOTA_BYTES) * 100;

    return NextResponse.json({
      success: true,
      totalUsed,
      quota: QUOTA_BYTES,
      percentUsed: Math.min(percentUsed, 100),
      breakdown: {
        raw: rawTotal,
        clips: clipsTotal,
        other: otherTotal,
      },
      fileCount: objects.length,
    });
  } catch (error) {
    console.error("Storage usage error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}