"use client";

import Link from "next/link";
import { isPlainClick, useNewPattern } from "./NewPatternDialog";

export function StartPatternLink({
  children,
  className = "text-link",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { open } = useNewPattern();
  return (
    <Link
      className={className}
      href="/create"
      aria-haspopup="dialog"
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        open();
      }}
    >
      {children}
    </Link>
  );
}
