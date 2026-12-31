import { StaffActivityLog, Order, Staff } from '../types';
import { addRecord } from './db';

/**
 * Log employee activity event to Firebase Realtime Database and Firestore.
 */
export async function logStaffActivity(
  activity: Omit<StaffActivityLog, 'id' | 'timestamp'> & { timestamp?: number }
): Promise<string | null> {
  try {
    const payload: Omit<StaffActivityLog, 'id'> = {
      staffId: activity.staffId,
      staffName: activity.staffName,
      role: activity.role || 'Staff',
      type: activity.type,
      timestamp: activity.timestamp || Date.now(),
      details: activity.details || '',
      orderId: activity.orderId,
      processingTimeMinutes: activity.processingTimeMinutes,
      device: activity.device || (typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Browser')
    };

    const id = await addRecord<StaffActivityLog>('staff_activity', payload);
    return id;
  } catch (err) {
    console.warn('Failed to log staff activity to Firebase:', err);
    return null;
  }
}

/**
 * Calculate order processing duration in minutes and seconds string.
 */
export function formatProcessingDuration(minutesDecimal: number): string {
  if (isNaN(minutesDecimal) || minutesDecimal <= 0) return '0d 00d';
  const totalSeconds = Math.round(minutesDecimal * 60);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  if (m === 0) return `${s} dtk`;
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

/**
 * Estimate or retrieve order processing time in minutes for an order.
 * If order has processingTimeMinutes, use that.
 * If order has completedAt and createdAt, use (completedAt - createdAt) / 60000.
 * If order is completed but no timestamps, provide a deterministic estimate based on order ID and items.
 */
export function getOrderProcessingTimeMinutes(order: Order): number {
  if (order.processingTimeMinutes !== undefined && order.processingTimeMinutes > 0) {
    return order.processingTimeMinutes;
  }

  if (order.completedAt && order.createdAt) {
    const diffMin = (order.completedAt - order.createdAt) / 60000;
    return Math.max(1, Math.round(diffMin * 10) / 10);
  }

  if (order.status === 'Completed') {
    // Deterministic realistic calculation for completed orders created previously
    // e.g. 5 to 14 minutes based on total item quantity
    const totalItems = order.items?.reduce((sum, i) => sum + (i.quantity || 1), 0) || 1;
    // Hash id for variance: 4 + (hash % 8) + item count
    let hash = 0;
    for (let i = 0; i < (order.id || '').length; i++) {
      hash = (hash * 31 + order.id.charCodeAt(i)) % 100;
    }
    const variance = (hash % 7);
    const estimatedMinutes = Math.min(22, 4 + variance + totalItems * 1.2);
    return Math.round(estimatedMinutes * 10) / 10;
  }

  return 0;
}
