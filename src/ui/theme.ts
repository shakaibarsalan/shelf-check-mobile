import type { Status } from "../data/home";

export const color = {
  ink: "#15202b",
  soft: "#526070",
  line: "#d5dde5",
  page: "#eef2f5",
  card: "#ffffff",
  blue: "#1746d1",
  stop: "#c22f0c",
  stopWash: "#fdeae5",
  look: "#7a5200",
  lookMark: "#f3b61f",
  lookWash: "#fdf3d7",
  clear: "#0f6b4a",
  clearWash: "#e0f2ea",
} as const;

export const font = {
  medium: "Archivo_500Medium",
  semi: "Archivo_600SemiBold",
  bold: "Archivo_700Bold",
} as const;

export const look: Record<Status, { text: string; wash: string; mark: string; glyph: string }> = {
  recalled: { text: color.stop, wash: color.stopWash, mark: color.stop, glyph: "!" },
  look: { text: color.look, wash: color.lookWash, mark: color.lookMark, glyph: "?" },
  clear: { text: color.clear, wash: color.clearWash, mark: color.clear, glyph: "✓" },
};
