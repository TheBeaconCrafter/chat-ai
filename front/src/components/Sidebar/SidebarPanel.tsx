import type { ReactNode } from "react";

export default function SidebarPanel({ children }: { children: ReactNode }) {
  /*
  The desktop sidebar: a flat column on the page plane, ruled off by one line.
  */
  return (
    <div
      className="brand-sidebar h-full overflow-hidden border-r border-base-300 bg-base-200"
    >
      {children}
    </div>
  );
}
