import { NextRequest, NextResponse } from "next/server";
import { UploadPartCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3Client } from "@/lib/aws-config";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { key, uploadId, partNumber } = body;

    // Validasi input
    if (!key || !uploadId || !partNumber) {
      return NextResponse.json(
        {
          success: false,
          error: "key, uploadId, dan partNumber wajib diisi",
        },
        { status: 400 }
      );
    }

    const command = new UploadPartCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: key,
      UploadId: uploadId,
      PartNumber: partNumber,
    });

    // URL ini berlaku 1 jam (3600 detik) - cukup untuk upload 1 potongan file
    const presignedUrl = await getSignedUrl(s3Client, command, {
      expiresIn: 3600,
    });

    return NextResponse.json({
      success: true,
      url: presignedUrl,
      partNumber: partNumber,
    });
  } catch (error) {
    console.error("Presign part error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}