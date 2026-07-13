import { NextRequest, NextResponse } from "next/server";
import { ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3Client } from "@/lib/aws-config";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "raw"; // "raw" atau "clips"
    const prefix = type === "clips" ? "clips/" : "raw/";

    const command = new ListObjectsV2Command({
      Bucket: process.env.S3_BUCKET_NAME,
      Prefix: prefix,
    });

    const response = await s3Client.send(command);
    const objects = response.Contents || [];

    const files = await Promise.all(
      objects.map(async (obj) => {
        const getCommand = new GetObjectCommand({
          Bucket: process.env.S3_BUCKET_NAME,
          Key: obj.Key,
        });

        const previewUrl = await getSignedUrl(s3Client, getCommand, {
          expiresIn: 3600,
        });

        return {
          key: obj.Key,
          size: obj.Size,
          lastModified: obj.LastModified,
          previewUrl,
        };
      })
    );

    files.sort(
      (a, b) =>
        new Date(b.lastModified || 0).getTime() -
        new Date(a.lastModified || 0).getTime()
    );

    return NextResponse.json({ success: true, files });
  } catch (error) {
    console.error("List media error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}