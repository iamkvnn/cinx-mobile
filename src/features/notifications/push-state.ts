import { create } from "zustand";

/** Whether this device's FCM token is registered with the notification service (so the server's pushes reach it). */
export const usePushState = create<{ registered: boolean; token: string | null; set: (token: string | null) => void }>()((set) => ({
  registered: false,
  token: null,
  set: (token) => set({ token, registered: token !== null }),
}));
