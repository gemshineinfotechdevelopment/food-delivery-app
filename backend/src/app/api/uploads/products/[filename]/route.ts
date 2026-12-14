import { connection, NextRequest, NextResponse } from "next/server";

import { readLocalProductImage } from "@/lib/image-storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> },
) {
  await connection();
  const { filename } = await context.params;
  const asset = readLocalProductImage(filename);
  if (!asset) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const headers: Record<string, string> = {
    "Content-Type": asset.contentType,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };
  if (asset.isSvg) {
    headers["Content-Security-Policy"] =
      "default-src 'none'; style-src 'unsafe-inline'";
  }

  return new NextResponse(new Uint8Array(asset.buffer), {
    status: 200,
    headers,
  });
}
