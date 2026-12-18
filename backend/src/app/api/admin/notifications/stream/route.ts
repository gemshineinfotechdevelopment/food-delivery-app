import { connection, NextRequest } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import type { AdminOrderSummary } from "@/lib/admin-types";
import {
  subscribeNewOrderNotifications,
  toOrderNotification,
} from "@/lib/order-notifications";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;

  const encoder = new TextEncoder();
  const role = auth.session.role;

  let cleanup: (() => void) | undefined;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const sendEvent = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          );
        } catch {
          closed = true;
        }
      };

      sendEvent("connected", {
        ok: true,
        serverTime: new Date().toISOString(),
      });

      const unsubscribe = subscribeNewOrderNotifications(
        (order: AdminOrderSummary) => {
          sendEvent("new-order", {
            notification: toOrderNotification(order, role),
          });
        },
      );

      const heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          closed = true;
        }
      }, 20000);

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
      };

      request.signal.addEventListener("abort", () => {
        cleanup?.();
        try {
          controller.close();
        } catch {
          // Stream already closed.
        }
      });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
