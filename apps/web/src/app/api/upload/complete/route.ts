import { NextRequest, NextResponse } from "next/server";
import { CompleteMultipartUploadCommand } from "@aws-sdk/client-s3";
import { s3Client } from "@/lib/aws-config";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { key, uploadId, parts } = body;

    // parts harus berbentuk array seperti:
    // [{ ETag: "abc123", PartNumber: 1 }, { ETag: "def456", PartNumber: 2 }, ...]
    if (!key || !uploadId || !parts || !Array.isArray(parts)) {
      return NextResponse.json(
        {
          success: false,
          error: "key, uploadId, dan parts (array) wajib diisi",
        },
        { status: 400 }
      );
    }

    const command = new CompleteMultipartUploadCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: parts,
      },
    });

    const response = await s3Client.send(command);

    return NextResponse.json({
      success: true,
      location: response.Location,
      key: key,
    });
  } catch (error) {
    console.error("Complete upload error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}