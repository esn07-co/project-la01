export interface SymbolInfo {
  id: string;
  name: string;
  color: string;
  svgPath: string;
  viewBox: string;
  gradientStart: string;
  gradientEnd: string;
}

export const SYMBOLS: Record<string, SymbolInfo> = {
  crown: {
    id: "crown",
    name: "Crown",
    color: "#ffc107",
    gradientStart: "#ffe082",
    gradientEnd: "#ffb300",
    viewBox: "0 0 24 24",
    svgPath: "M4,8 C4,5 7,4 12,4 C17,4 20,5 20,8 C20,10 18,11 15,11 H9 C6,11 4,10 4,8 M6,13 H18 V15 H6 Z M12,16 A2.5,2.5 0 1,1 9.5,18.5 A2.5,2.5 0 0,1 12,16 Z"
  },
  flag: {
    id: "flag",
    name: "Flag",
    color: "#00b2ff",
    gradientStart: "#90caf9",
    gradientEnd: "#1e88e5",
    viewBox: "0 0 24 24",
    svgPath: "M21,12 C18,7 13,5 9,7 C5,9 3,12 3,12 C3,12 5,15 9,17 C13,19 18,17 21,12 M8,12 A2,2 0 1,1 10,10 A2,2 0 0,1 8,12 M14,12 A2,2 0 1,1 16,10 A2,2 0 0,1 14,12 M2,10 C2,10 4,11 4,12 C4,13 2,14 2,14 C3,13 3,11 2,10 Z"
  },
  heart: {
    id: "heart",
    name: "Heart",
    color: "#ff3e3e",
    gradientStart: "#ef9a9a",
    gradientEnd: "#e53935",
    viewBox: "0 0 24 24",
    svgPath: "M12,20 C12,20 4.5,13.2 4.5,8.8 C4.5,5.7 7.3,3.5 10.3,3.5 C12,3.5 13.3,4.4 14,5.7 C14.7,4.4 16,3.5 17.7,3.5 C20.7,3.5 23.5,5.7 23.5,8.8 C23.5,13.2 12,20 12,20 Z M9.5,8.5 A1.5,1.5 0 1,1 8,10 A1.5,1.5 0 0,1 9.5,8.5 Z M14.5,8.5 A1.5,1.5 0 1,1 13,10 A1.5,1.5 0 0,1 14.5,8.5 Z"
  },
  spade: {
    id: "spade",
    name: "Spade",
    color: "#ff5722",
    gradientStart: "#ffab91",
    gradientEnd: "#d84315",
    viewBox: "0 0 24 24",
    svgPath: "M12,7 L12,3 M12,7 L9,4 M12,7 L15,4 M5,9 C3,11 3,15 6,17 C9,19 11,18 12,15 C13,18 15,19 18,17 C21,15 21,11 19,9 C17,7 13,8 12,10 C11,8 7,7 5,9 Z"
  },
  diamond: {
    id: "diamond",
    name: "Diamond",
    color: "#ab47bc",
    gradientStart: "#e1bee7",
    gradientEnd: "#8e24aa",
    viewBox: "0 0 24 24",
    svgPath: "M4,4 H20 V20 H4 Z M12,7 A5,5 0 1,1 7,12 A5,5 0 0,1 12,7 M12,9 A3,3 0 1,0 15,12 A3,3 0 0,0 12,9 M6,6 H8 V8 H6 Z M16,6 H18 V8 H16 Z M16,16 H18 V18 H16 Z M6,16 H8 V18 H6 Z"
  },
  club: {
    id: "club",
    name: "Club",
    color: "#00e701",
    gradientStart: "#80cbc4",
    gradientEnd: "#00695c",
    viewBox: "0 0 24 24",
    svgPath: "M8,5.5 A3.5,3.5 0 1,1 4.5,9 A3.5,3.5 0 0,1 8,5.5 Z M16,5.5 A3.5,3.5 0 1,1 12.5,9 A3.5,3.5 0 0,1 16,5.5 Z M12,12.5 A3.5,3.5 0 1,1 8.5,16 A3.5,3.5 0 0,1 12,12.5 Z M12,9 L12,12.5 M8,9 L12,11 M16,9 L12,11"
  }
};

export const SYMBOL_KEYS = ["crown", "flag", "heart", "spade", "diamond", "club"] as const;
export type SymbolKey = typeof SYMBOL_KEYS[number];
