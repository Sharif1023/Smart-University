import {useEffect,useState} from "react";
import {api} from "../api/client";
export function useLoad<T>(path: string, tick = 0) {
  const [attempt, setAttempt] = useState(0);
  const [state, set] = useState<{ data?: T; error?: string; total: number }>({
    total: 0,
  });
  useEffect(() => {
    let alive = true;
    set({ total: 0 });
    api<T>(path)
      .then((r) => {
        if (alive) set({ data: r.data, total: r.meta?.total ?? 0 });
      })
      .catch((e) => {
        if (alive) set({ error: e.message, total: 0 });
      });
    return () => {
      alive = false;
    };
  }, [path, tick, attempt]);
  return { ...state, retry: () => setAttempt((value) => value + 1) };
}
