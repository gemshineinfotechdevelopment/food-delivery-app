import { EventEmitter } from "node:events";

import type { PanelRole } from "./admin-auth";
import type { AdminOrderSummary } from "./admin-types";

export interface OrderNotificationItem {
  id: string;
  orderId: string;
  customerName: string;
  customerPhone: string;
  itemsSummary: string;
  totalAmount: number;
  status: AdminOrderSummary["status"];
  paymentMethod: string;
  orderDate: string;
  createdAt: string;
  customerEmail?: string;
  deliveryAddress?: string;
}

const NEW_ORDER_EVENT = "new-order";

interface GlobalOrderBus {
  __spiceCraftOrderBus?: EventEmitter;
}

const globalForBus = globalThis as unknown as GlobalOrderBus;

function getOrderBus(): EventEmitter {
  if (!globalForBus.__spiceCraftOrderBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(100);
    globalForBus.__spiceCraftOrderBus = emitter;
  }
  return globalForBus.__spiceCraftOrderBus;
}

export function toOrderNotification(
  order: AdminOrderSummary,
  role: PanelRole,
): OrderNotificationItem {
  return {
    id: order.id,
    orderId: order.id,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    itemsSummary: order.itemsSummary,
    totalAmount: role === "admin" ? 0 : order.totalAmount,
    status: order.status,
    paymentMethod: order.paymentMethod,
    orderDate: order.orderDate,
    createdAt: order.createdAt ?? order.orderDate,
    customerEmail: order.customerEmail,
    deliveryAddress: order.deliveryAddress,
  };
}

export function publishNewOrderNotification(order: AdminOrderSummary): void {
  getOrderBus().emit(NEW_ORDER_EVENT, order);
}

export function subscribeNewOrderNotifications(
  listener: (order: AdminOrderSummary) => void,
): () => void {
  const bus = getOrderBus();
  bus.on(NEW_ORDER_EVENT, listener);
  return () => {
    bus.off(NEW_ORDER_EVENT, listener);
  };
}
