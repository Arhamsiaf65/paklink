import { create } from "zustand";
import { persist } from "zustand/middleware";

interface PushPromptState {
  /** True once the user closed the "turn on notifications" prompt on this browser. */
  dismissed: boolean;
  dismiss: () => void;
}

/** Remembers, per browser, that the dashboard's push prompt was closed so it does not nag. */
export const usePushPromptStore = create<PushPromptState>()(
  persist(
    (set) => ({
      dismissed: false,
      dismiss: () => set({ dismissed: true }),
    }),
    { name: "parklink-push-prompt" },
  ),
);
