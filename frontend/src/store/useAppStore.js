import { create } from "zustand";

let autoLockTimer = null;

export const useAppStore = create((set) => ({
  user: null,
  unreadNotifications: 0,
  sidebarOpen: false,
  activeConversationId: null,
  aiMode: "smart",
  // Privacy lock for sensitive revenue figures (memory-only; always resets to hidden on reload/logout)
  revenueUnlocked: false,
  setUser: (user) => set({ user }),
  setUnreadNotifications: (unreadNotifications) => set({ unreadNotifications }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setActiveConversationId: (activeConversationId) => set({ activeConversationId }),
  setAiMode: (aiMode) => set({ aiMode }),
  unlockRevenue: (durationMs = 2 * 60 * 1000) => {
    if (autoLockTimer) clearTimeout(autoLockTimer);
    set({ revenueUnlocked: true });
    autoLockTimer = setTimeout(() => {
      set({ revenueUnlocked: false });
      autoLockTimer = null;
    }, durationMs);
  },
  lockRevenue: () => {
    if (autoLockTimer) {
      clearTimeout(autoLockTimer);
      autoLockTimer = null;
    }
    set({ revenueUnlocked: false });
  },
  reset: () => {
    if (autoLockTimer) {
      clearTimeout(autoLockTimer);
      autoLockTimer = null;
    }
    set({
      user: null,
      unreadNotifications: 0,
      activeConversationId: null,
      aiMode: "smart",
      revenueUnlocked: false,
    });
  },
}));
