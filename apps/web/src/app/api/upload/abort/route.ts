import { NextRequest, NextResponse } from "next/server";
import { AbortMultipartUploadCommand } from "@aws-sdk/client-s3";
import { s3Client } from "@/lib/aws-config";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { key, uploadId } = body;

    if (!key || !uploadId) {
      return NextResponse.json(
        { success: false, error: "key dan uploadId wajib diisi" },
        { status: 400 }
      );
    }

    const command = new AbortMultipartUploadCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: key,
      UploadId: uploadId,
    });

    await s3Client.send(command);

    return NextResponse.json({
      success: true,
      message: "Upload berhasil dibatalkan",
    });
  } catch (error) {
    console.error("Abort upload error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}