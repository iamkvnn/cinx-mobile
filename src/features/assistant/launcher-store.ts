import { create } from "zustand";

/** Whether the general CozX sheet is open; the CozX tab and any "Hỏi CozX" entry open it. */
export const useAssistantSheet = create<{ open: boolean; setOpen: (open: boolean) => void }>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));

export const openAssistant = () => useAssistantSheet.getState().setOpen(true);
