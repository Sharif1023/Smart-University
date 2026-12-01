import {useEffect,useState} from "react";
const semesterStorageKey = "campus.semester";
export function getSemesterId() {
  return window.localStorage.getItem(semesterStorageKey) ?? "";
}
export function setSemesterId(id: string) {
  window.localStorage.setItem(semesterStorageKey, id);
  window.dispatchEvent(new CustomEvent("semester-change", { detail: id }));
}
export function useSemesterId() {
  const [id, setId] = useState(getSemesterId);
  useEffect(() => {
    const update = (event: Event) =>
      setId(
        event instanceof CustomEvent && typeof event.detail === "string"
          ? event.detail
          : getSemesterId(),
      );
    window.addEventListener("semester-change", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("semester-change", update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return id;
}
