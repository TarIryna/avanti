export const buttonColors = {
  graphite: "#363432",
  graphiteHover: "#514E4B",
  graphiteActive: "#242220",
  white: "#FFFFFF",
  softHover: "#F0EDE9",
  neutral: "#EAE5DF",
  neutralHover: "#DED8D1",
  danger: "#A83E3E",
  dangerHover: "#923333",
  disabled: "#E5E3E0",
  disabledText: "#999591",
  focus: "#82786E",
} as const;

export const buttonSizes = {
  xs: { height: 28, padding: 10, fontSize: 12 },
  sm: { height: 36, padding: 14, fontSize: 13 },
  md: { height: 44, padding: 20, fontSize: 14 },
  lg: { height: 48, padding: 24, fontSize: 16 },
} as const;
