import { NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import {
  deleteStoredProductImage,
  ImageValidationError,
  saveProductImage,
  type ImageUploadFolder,
} from "@/lib/image-storage";

export async function POST(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  try {
    const formData = await request.formData();
    const fileEntry = formData.get("file");
    const previousTempUrl = formData.get("previousTempUrl");
    const rawFolder = formData.get("folder");
    const folder: ImageUploadFolder =
      rawFolder === "categories" ? "categories" : "products";

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Please attach an image file under the 'file' field." },
        { status: 400 },
      );
    }

    const uploaded = await saveProductImage(fileEntry, folder);

    if (
      typeof previousTempUrl === "string" &&
      previousTempUrl.trim() &&
      previousTempUrl.trim() !== uploaded.url
    ) {
      await deleteStoredProductImage(previousTempUrl.trim());
    }

    return NextResponse.json(uploaded, { status: 201 });
  } catch (error) {
    if (error instanceof ImageValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Unable to upload product image. Please try again." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  try {
    let url = request.nextUrl.searchParams.get("url") ?? "";
    if (!url) {
      const body = (await request.json().catch(() => null)) as {
        url?: unknown;
      } | null;
      if (body && typeof body.url === "string") {
        url = body.url;
      }
    }

    if (!url.trim()) {
      return NextResponse.json(
        { error: "Image url is required." },
        { status: 400 },
      );
    }

    const deleted = await deleteStoredProductImage(url);
    return NextResponse.json({ deleted });
  } catch {
    return NextResponse.json(
      { error: "Unable to delete uploaded image." },
      { status: 500 },
    );
  }
}
