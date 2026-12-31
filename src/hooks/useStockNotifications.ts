import { useState, useEffect, useRef, useCallback } from 'react';
import { InventoryItem, StockNotification } from '../types';
import { 
  subscribeToFirestoreInventory, 
  updateFirestoreStockQuantity, 
  updateFirestoreStockThreshold 
} from '../lib/db';
import { useDataStore } from '../dataStore';
import { useStore } from '../store';
import { playOrderChime } from '../lib/audio';

const STORAGE_KEY_NOTIFICATIONS = 'mainstay_stock_notifications_v1';
const STORAGE_KEY_GLOBAL_THRESHOLD = 'mainstay_low_stock_threshold';
const STORAGE_KEY_SOUND = 'mainstay_stock_notification_sound';

export function useStockNotifications() {
  const { inventory: storeInventory } = useDataStore();
  const { showToast } = useStore();

  // Defined Global Fallback Threshold (default 5)
  const [globalThreshold, setGlobalThresholdState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_GLOBAL_THRESHOLD);
      return saved ? Math.max(1, parseInt(saved, 10)) : 5;
    } catch {
      return 5;
    }
  });

  // Sound alert enabled preference
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SOUND);
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  // Persisted notifications
  const [notifications, setNotifications] = useState<StockNotification[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Failed to parse saved stock notifications:', e);
    }
    return [];
  });

  // Firestore live status
  const [isListeningFirestore, setIsListeningFirestore] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);

  // Track previous quantities to identify exact drop events
  const prevQuantitiesRef = useRef<Map<string, number>>(new Map());
  const initialSyncDoneRef = useRef(false);

  // Sync to local storage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(notifications.slice(0, 100)));
    } catch (e) {
      console.warn('Failed to save stock notifications:', e);
    }
  }, [notifications]);

  const setGlobalThreshold = useCallback((val: number) => {
    const clean = Math.max(1, val);
    setGlobalThresholdState(clean);
    try {
      localStorage.setItem(STORAGE_KEY_GLOBAL_THRESHOLD, String(clean));
    } catch {}
  }, []);

  const setSoundEnabled = useCallback((val: boolean) => {
    setSoundEnabledState(val);
    try {
      localStorage.setItem(STORAGE_KEY_SOUND, String(val));
    } catch {}
  }, []);

  // Helper to get effective threshold of an item
  const getEffectiveThreshold = useCallback(
    (item: InventoryItem) => {
      return typeof item.minThreshold === 'number' && item.minThreshold > 0
        ? item.minThreshold
        : globalThreshold;
    },
    [globalThreshold]
  );

  // Core trigger processor for items (from Firestore snapshot or store)
  const processInventoryItems = useCallback(
    (items: InventoryItem[], isLiveFirestoreUpdate: boolean = true) => {
      if (!items || items.length === 0) return;

      const now = Date.now();
      setLastCheckedAt(new Date());

      setNotifications((currentNotifications) => {
        let updated = [...currentNotifications];
        let newDropDetected = false;
        let lastDroppedItem: InventoryItem | null = null;
        let dropSeverity: 'critical' | 'warning' = 'warning';

        for (const item of items) {
          if (!item.id || item.type === 'fixed') continue;

          const thresh = getEffectiveThreshold(item);
          const currentQty = Number(item.quantity) || 0;
          const prevQty = prevQuantitiesRef.current.get(item.id);

          // Update previous quantity map
          prevQuantitiesRef.current.set(item.id, currentQty);

          const isLow = currentQty <= thresh;
          const isCritical = currentQty <= 0;
          const currentSeverity: 'critical' | 'warning' = isCritical ? 'critical' : 'warning';

          // Condition for a drop trigger:
          // 1. If previous quantity was known and greater than current quantity, AND current is now <= threshold
          // 2. OR on live updates, previous was above threshold and dropped below
          // 3. OR initial sync: if currently below threshold and no notification exists yet
          const droppedBelowThreshold =
            prevQty !== undefined && prevQty > thresh && currentQty <= thresh;
          const decreasedWhileLow =
            prevQty !== undefined && prevQty > currentQty && currentQty <= thresh;

          if (isLow) {
            const existingIndex = updated.findIndex((n) => n.itemId === item.id);

            const message = isCritical
              ? `Stok ${item.name} HABIS (0 ${item.unit}) di database Firestore! Segera lakukan restock.`
              : `Stok ${item.name} menipis di Firestore: tersisa ${currentQty} ${item.unit} (Batas Min: ${thresh} ${item.unit}).`;

            if (existingIndex >= 0) {
              // Update existing notification with latest quantity & severity
              const existing = updated[existingIndex];
              const quantityChanged = existing.currentQuantity !== currentQty;

              updated[existingIndex] = {
                ...existing,
                currentQuantity: currentQty,
                threshold: thresh,
                severity: currentSeverity,
                message,
                dismissed: false, // Re-surface if quantity changed or still low
                read: quantityChanged ? false : existing.read,
                triggeredAt: quantityChanged ? now : existing.triggeredAt,
                previousQuantity: prevQty
              };

              if (quantityChanged && prevQty !== undefined && prevQty > currentQty) {
                newDropDetected = true;
                lastDroppedItem = item;
                dropSeverity = currentSeverity;
              }
            } else {
              // Create brand new notification
              const newNotification: StockNotification = {
                id: `stock-notif-${item.id}-${now}`,
                itemId: item.id,
                itemName: item.name,
                itemType: 'raw',
                currentQuantity: currentQty,
                threshold: thresh,
                unit: item.unit || 'unit',
                category: item.category,
                severity: currentSeverity,
                triggeredAt: now,
                read: false,
                dismissed: false,
                message,
                previousQuantity: prevQty
              };
              updated.unshift(newNotification);

              if (initialSyncDoneRef.current || droppedBelowThreshold || decreasedWhileLow) {
                newDropDetected = true;
                lastDroppedItem = item;
                dropSeverity = currentSeverity;
              }
            }
          } else {
            // Item quantity is now healthy (> threshold)
            // Auto-resolve or mark dismissed notifications for this item
            const existingIndex = updated.findIndex((n) => n.itemId === item.id);
            if (existingIndex >= 0 && !updated[existingIndex].dismissed) {
              updated[existingIndex] = {
                ...updated[existingIndex],
                currentQuantity: currentQty,
                dismissed: true,
                read: true
              };
            }
          }
        }

        // Trigger Audio & Toast if a drop was detected on a live update
        if (newDropDetected && isLiveFirestoreUpdate && lastDroppedItem) {
          const finalSeverity = dropSeverity;
          if (soundEnabled) {
            try {
              playOrderChime({
                type: finalSeverity === 'critical' ? 'urgent' : 'ping',
                volume: 0.85
              });
            } catch (err) {
              console.warn('Audio chime playback notice:', err);
            }
          }
          const itemLabel = (lastDroppedItem as InventoryItem).name;
          const qtyLabel = `${(lastDroppedItem as InventoryItem).quantity} ${(lastDroppedItem as InventoryItem).unit}`;
          showToast(
            finalSeverity === 'critical'
              ? `🚨 [Firestore Alert] Stok ${itemLabel} HABIS! Segera restock.`
              : `⚠️ [Firestore Alert] Stok ${itemLabel} menipis: tersisa ${qtyLabel}!`
          );
        }

        return updated;
      });

      initialSyncDoneRef.current = true;
    },
    [getEffectiveThreshold, soundEnabled, showToast]
  );

  // 1. Subscribe to Firestore database directly
  useEffect(() => {
    setIsListeningFirestore(true);
    let unsubscribe: (() => void) | null = null;

    try {
      unsubscribe = subscribeToFirestoreInventory(
        (firestoreItems) => {
          setIsListeningFirestore(true);
          processInventoryItems(firestoreItems, true);
        },
        (err) => {
          console.warn('Firestore stock listener error, falling back to dataStore:', err);
          setIsListeningFirestore(false);
        }
      );
    } catch (err) {
      console.warn('Failed to attach Firestore stock listener:', err);
      setIsListeningFirestore(false);
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
      setIsListeningFirestore(false);
    };
  }, [processInventoryItems]);

  // 2. Also listen to store inventory updates as a responsive fallback
  useEffect(() => {
    if (storeInventory && storeInventory.length > 0) {
      processInventoryItems(storeInventory, false);
    }
  }, [storeInventory, processInventoryItems]);

  // Actions
  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, dismissed: true, read: true } : n))
    );
  }, []);

  const clearDismissed = useCallback(() => {
    setNotifications((prev) => prev.filter((n) => !n.dismissed));
  }, []);

  // Quick Restock an item directly in Firestore
  const quickRestock = useCallback(
    async (itemId: string, addQuantity: number) => {
      const target = storeInventory.find((i) => i.id === itemId);
      const currentQty = target ? target.quantity : 0;
      const nextQty = currentQty + addQuantity;

      try {
        await updateFirestoreStockQuantity(itemId, nextQty);
        showToast(`Berhasil restock ${target?.name || 'item'}: +${addQuantity} ${target?.unit || 'unit'}`);
        // Mark notification as read/resolved
        setNotifications((prev) =>
          prev.map((n) =>
            n.itemId === itemId
              ? { ...n, currentQuantity: nextQty, read: true, dismissed: nextQty > n.threshold }
              : n
          )
        );
      } catch (err: any) {
        console.error('Quick restock failed:', err);
        showToast('Gagal memperbarui stok di Firestore: ' + (err.message || 'Error'));
      }
    },
    [storeInventory, showToast]
  );

  // Update Item Threshold directly in Firestore
  const updateItemThreshold = useCallback(
    async (itemId: string, newThreshold: number) => {
      try {
        await updateFirestoreStockThreshold(itemId, newThreshold);
        const target = storeInventory.find((i) => i.id === itemId);
        showToast(`Batas minimum ${target?.name || 'item'} diubah ke: ${newThreshold} ${target?.unit || 'unit'}`);
        // Re-evaluate notification
        setNotifications((prev) =>
          prev.map((n) =>
            n.itemId === itemId ? { ...n, threshold: newThreshold } : n
          )
        );
      } catch (err: any) {
        console.error('Update threshold failed:', err);
        showToast('Gagal mengubah batas minimum di Firestore.');
      }
    },
    [storeInventory, showToast]
  );

  // Test Notification Trigger
  const triggerTestNotification = useCallback(() => {
    const now = Date.now();
    const testItem: StockNotification = {
      id: `test-notif-${now}`,
      itemId: 'test-item-demo',
      itemName: 'Sirup Salted Caramel (Simulasi Drop)',
      itemType: 'raw',
      currentQuantity: 1,
      threshold: 3,
      unit: 'botol',
      category: 'Sirup & Pemanis',
      severity: 'warning',
      triggeredAt: now,
      read: false,
      dismissed: false,
      message: 'SIMULASI: Stok Sirup Salted Caramel turun di bawah batas threshold (tersisa 1 dari min 3 botol).',
      previousQuantity: 4
    };

    setNotifications((prev) => [testItem, ...prev]);

    if (soundEnabled) {
      try {
        playOrderChime({ type: 'urgent', volume: 0.9 });
      } catch {}
    }

    showToast('🔔 [Tes Pemicu] Notifikasi stok simulasi berhasil dipicu!');
  }, [soundEnabled, showToast]);

  // Active (non-dismissed) notifications
  const activeNotifications = notifications.filter((n) => !n.dismissed);
  const unreadCount = activeNotifications.filter((n) => !n.read).length;
  const criticalCount = activeNotifications.filter((n) => n.severity === 'critical').length;
  const warningCount = activeNotifications.filter((n) => n.severity === 'warning').length;

  return {
    notifications,
    activeNotifications,
    unreadCount,
    criticalCount,
    warningCount,
    globalThreshold,
    setGlobalThreshold,
    soundEnabled,
    setSoundEnabled,
    markAsRead,
    markAllAsRead,
    dismissNotification,
    clearDismissed,
    quickRestock,
    updateItemThreshold,
    triggerTestNotification,
    isListeningFirestore,
    lastCheckedAt
  };
}
