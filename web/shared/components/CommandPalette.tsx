import {useEffect,useRef,useState} from "react";
export default function CommandPalette({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
    if (open) requestAnimationFrame(() => search.current?.focus());
  }, [open]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k")
        return;
      const target = event.target as HTMLElement;
      if (
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      )
        return;
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const normalized = query.trim().toLowerCase();
  const results = items.filter(([path, title]) =>
    (path + " " + title).toLowerCase().includes(normalized),
  );

  return (
    <>
      <button
        className="quick-open"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span>⌕</span>
        <span>Search workspace</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog
        className="command-palette"
        ref={dialog}
        aria-label="Search workspace"
        onClose={() => {
          setOpen(false);
          setQuery("");
        }}
      >
        <div className="command-search">
          <label className="sr-only" htmlFor="workspace-search">
            Search pages and services
          </label>
          <input
            id="workspace-search"
            ref={search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search pages and services…"
            autoComplete="off"
          />
          <button aria-label="Close search" onClick={() => setOpen(false)}>
            Esc
          </button>
        </div>
        <p className="command-caption">PAGES AND SERVICES</p>
        <ul className="command-results">
          {results.map(([path, title]) => (
            <li key={path}>
              <button
                onClick={() => {
                  location.hash = "/" + path;
                  setOpen(false);
                }}
              >
                <span>{title}</span>
                <small>{path.replaceAll("/", " · ")}</small>
              </button>
            </li>
          ))}
        </ul>
        {!results.length && (
          <p className="command-empty">No pages match “{query}”.</p>
        )}
        <p className="command-hint">
          Use the search box to filter your role’s workspace.
        </p>
      </dialog>
    </>
  );
}
