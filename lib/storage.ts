"use client";

import type { Pattern } from "./pattern";

// Storage is behind these functions on purpose. Today it is the browser's
// localStorage (no accounts needed, roughly 5 MB total). When you add accounts,
// replace the bodies with calls to your database and nothing else changes.

const KEY = "patterns:v1";

// Squares are stored as one character each (base 36, so up to 36 colors) instead
// of a JSON list, which is about 10x smaller. Older saves (plain lists) still load.
type Stored = Omit<Pattern, "cells"> & { cells: string | number[] };

const encode = (cells: number[]) => cells.map((c) => c.toString(36)).join("");
const decode = (cells: string | number[]) =>
  typeof cells === "string"
    ? Array.from(cells, (ch) => parseInt(ch, 36) || 0)
    : cells;

function readAll(): Pattern[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    return (JSON.parse(raw) as Stored[]).map((s) => ({
      ...s,
      cells: decode(s.cells),
    }));
  } catch {
    return [];
  }
}

// Returns false if the browser refused to save (usually: storage is full).
function writeAll(list: Pattern[]): boolean {
  try {
    const stored: Stored[] = list.map((p) => ({
      ...p,
      cells: encode(p.cells),
    }));
    localStorage.setItem(KEY, JSON.stringify(stored));
    return true;
  } catch {
    return false;
  }
}

export const listPatterns = () =>
  readAll().sort((a, b) => b.updatedAt - a.updatedAt);

export const getPattern = (id: string) =>
  readAll().find((p) => p.id === id) ?? null;

export function savePattern(p: Pattern): boolean {
  const list = readAll().filter((x) => x.id !== p.id);
  list.push({ ...p, updatedAt: Date.now() });
  return writeAll(list);
}

export const deletePattern = (id: string) =>
  writeAll(readAll().filter((p) => p.id !== id));
