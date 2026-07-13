import { NextRequest, NextResponse } from "next/server";
import { CreateMultipartUploadCommand } from "@aws-sdk/client-s3";
import { s3Client } from "@/lib/aws-config";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { fileName, fileType } = body;

    // Validasi input dasar
    if (!fileName || !fileType) {
      return NextResponse.json(
        { success: false, error: "fileName dan fileType wajib diisi" },
        { status: 400 }
      );
    }

    // Kita kasih prefix "raw/" + timestamp supaya nama file unik
    // dan terorganisir (raw = video mentah, belum diproses)
    const timestamp = Date.now();
    const key = `raw/${timestamp}-${fileName}`;

    const command = new CreateMultipartUploadCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: key,
      ContentType: fileType,
    });

    const response = await s3Client.send(command);

    return NextResponse.json({
      success: true,
      uploadId: response.UploadId,
      key: key,
    });
  } catch (error) {
    console.error("Init upload error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}