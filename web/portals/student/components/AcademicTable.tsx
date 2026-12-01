import { type ReactNode } from "react";

export function PortalTable({ headings, children, className = "" }: { headings: string[]; children: ReactNode; className?: string }) {
  return <div className="portal-table-wrap" tabIndex={0} role="region" aria-label={headings.slice(0, 3).join(", ") + " table"}><table className={"portal-table " + className}><thead><tr>{headings.map((heading, index) => <th scope="col" key={heading + index}>{heading}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

export function PageTabs({ items, current, change, label }: { items: string[]; current: string; change: (value: string) => void; label: string }) {
  return <nav className="portal-tabs" aria-label={label}>{items.map((item) => <button type="button" key={item} aria-pressed={current === item} onClick={() => change(item)}>{item}</button>)}</nav>;
}
