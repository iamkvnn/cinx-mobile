/** Token values (src/styles/tokens.css) for props that cannot take a class: icons, spinners, the tab bar. */
export const colors = {
  brand: "#4338ca",
  brandHover: "#3730a3",
  brandSubtle: "#e8e7fb",
  brandDepth: "#2f2791",
  fg: "#14132b",
  fgMuted: "#51506e",
  fgSubtle: "#64637f",
  line: "#e4e4f0",
  lineStrong: "#d0d0e2",
  soft: "#eeeef7",
  surface: "#ffffff",
  canvas: "#f5f5fb",
  ink: "#16143a",
  ok: "#16a34a",
  okStrong: "#15803d",
  bad: "#c81e1e",
  badStrong: "#b91c1c",
  badSubtle: "#fef2f2",
  warn: "#d97706",
  pop: "#84cc16",
  popDepth: "#5d8f10",
  onPop: "#1f3a05",
  ai: "#7c3aed",
  aiSubtle: "#f3ecff",
  star: "#f59e0b",
  white: "#ffffff",
} as const;

/** A token colour at an opacity, for a border or a scrim a class cannot carry as state. */
export function alpha(hex: string, opacity: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${opacity})`;
}
