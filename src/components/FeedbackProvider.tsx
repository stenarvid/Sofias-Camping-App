import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from "react";
import { useAudioPlayer, setAudioModeAsync } from "expo-audio";
import { useSQLiteContext } from "expo-sqlite";
import { registerFeedback } from "@/src/lib/feedback";

const Context = createContext({
  enabled: true,
  setEnabled: async (_value: boolean) => {},
});
export const useFeedbackSettings = () => useContext(Context);
export function FeedbackProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const [enabled, updateEnabled] = useState(true);
  const tap = useAudioPlayer(require("../../assets/sounds/tap.wav"));
  const success = useAudioPlayer(require("../../assets/sounds/success.wav"));
  // Sound settings live in SQLite with the rest of the user's preferences.
  useEffect(() => {
    let live = true;
    void db
      .getFirstAsync<{ value: string }>(
        "SELECT value FROM app_preferences WHERE key='sounds'",
      )
      .then((row) => {
        if (live) updateEnabled(row?.value !== "off");
      })
      .catch(() => {
        /* Keep the default if the sound preference cannot be loaded. */
      });
    void setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: "mixWithOthers",
    }).catch(() => {});
    return () => {
      live = false;
    };
  }, [db]);
  useEffect(() => {
    let live = true;
    // UI actions call a small shared function; only this provider owns audio players.
    registerFeedback((sound) => {
      if (!enabled) return;
      const player = sound === "success" ? success : tap;
      try {
        player.volume = 0.35;
        void player
          .seekTo(0)
          .then(() => {
            if (live) player.play();
          })
          .catch(() => {});
      } catch {
        /* Sound must never block an action. */
      }
    });
    return () => {
      live = false;
      registerFeedback(null);
    };
  }, [enabled, tap, success]);
  const setEnabled = async (value: boolean) => {
    await db.runAsync(
      "INSERT OR REPLACE INTO app_preferences (key,value) VALUES ('sounds',?)",
      value ? "on" : "off",
    );
    updateEnabled(value);
  };
  return (
    <Context.Provider value={{ enabled, setEnabled }}>
      {children}
    </Context.Provider>
  );
}
