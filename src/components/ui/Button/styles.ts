import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { buttonColors as colors, buttonSizes } from "../../../styles/buttonTokens";

export type ButtonVariant = "primary" | "secondary" | "neutral" | "ghost" | "danger";
export type ButtonSize = keyof typeof buttonSizes;

const palettes = {
  primary: {
    text: `var(--avanti-primary-text, ${colors.white})`,
    background: `var(--avanti-primary-bg, ${colors.graphite})`,
    border: "transparent",
    hover: `var(--avanti-primary-hover, ${colors.graphiteHover})`,
    active: `var(--avanti-primary-active, ${colors.graphiteActive})`,
  },
  secondary: { text: colors.graphite, background: "transparent", border: colors.graphite, hover: colors.softHover, active: colors.neutral },
  neutral: { text: colors.graphite, background: colors.neutral, border: "transparent", hover: colors.neutralHover, active: colors.neutralHover },
  ghost: { text: colors.graphite, background: "transparent", border: "transparent", hover: colors.softHover, active: colors.neutral },
  danger: { text: colors.white, background: colors.danger, border: "transparent", hover: colors.dangerHover, active: colors.dangerHover },
};

interface StyleProps {
  href?: string | object;
  $variant: ButtonVariant;
  $size: ButtonSize;
  $fullWidth: boolean;
  $iconOnly: boolean;
  $width?: number | string;
}

const spin = keyframes`to { transform: rotate(360deg); }`;

export const StyledButton = styled("button", {
  shouldForwardProp: (prop) => prop !== "as" && !prop.startsWith("$"),
})<StyleProps>`
  --button-height: ${({ $size }) => buttonSizes[$size].height}px;
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-sizing: border-box;
  min-height: var(--button-height);
  max-width: 100%;
  width: ${({ $fullWidth, $iconOnly, $width }) =>
    $iconOnly ? "var(--button-height)" : $fullWidth ? "100%" : $width ? `${$width}px` : "fit-content"};
  padding: 0 ${({ $size, $iconOnly }) => $iconOnly ? 0 : buttonSizes[$size].padding}px;
  border: 1px solid ${({ $variant }) => palettes[$variant].border};
  border-radius: 8px;
  color: ${({ $variant }) => palettes[$variant].text};
  font-family: inherit;
  font-size: ${({ $size }) => buttonSizes[$size].fontSize}px;
  font-weight: 500;
  line-height: 1.4;
  text-decoration: none;
  overflow-wrap: anywhere;
  cursor: pointer;

  && { background-color: ${({ $variant }) => palettes[$variant].background}; }

  @media (hover: hover) {
    &&:not(:disabled):not([aria-disabled="true"]):hover {
      background-color: ${({ $variant }) => palettes[$variant].hover};
    }
  }

  &&:not(:disabled):not([aria-disabled="true"]):active {
    background-color: ${({ $variant }) => palettes[$variant].active};
  }

  &:focus-visible {
    outline: 2px solid ${colors.focus};
    outline-offset: 2px;
  }

  &&:disabled, &&[aria-disabled="true"] {
    background-color: ${colors.disabled};
    border-color: ${colors.disabled};
    color: ${colors.disabledText};
    cursor: not-allowed;
  }

  @media (max-width: 767px) {
    --button-height: max(44px, ${({ $size }) => buttonSizes[$size].height}px);
    min-width: 44px;
  }

  @media (prefers-reduced-motion: no-preference) {
    transition: background-color 180ms ease, border-color 180ms ease, color 180ms ease;
  }
`;

export const LoadingContent = styled.span`
  position: absolute;
  inset: 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  pointer-events: none;

  > span:last-child:not(:first-child) {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
`;

export const Spinner = styled.span`
  flex: 0 0 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;

  @media (prefers-reduced-motion: no-preference) {
    animation: ${spin} 700ms linear infinite;
  }
`;
