import { css } from "@emotion/react";
import styled from "@emotion/styled";

const buttonStyles = css`
  border: 1px solid #b9bcc2;
  padding: 4px 12px;
  font-size: 14px;
  font-weight: 600;
  border-radius: 16px;
  background: white;

  &:focus-visible {
    outline: 2px solid #365d96;
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  @media (hover: hover) {
    &:enabled:hover {
      background-color: #f5f6f8;
      border-color: #777e89;
    }
  }

  &:enabled:active {
    background-color: #e9ecf1;
  }

  @media (prefers-reduced-motion: no-preference) {
    transition: background-color 150ms ease, border-color 150ms ease;
  }
`;

export const StyledButton = styled.button`
  &[type="button"],
  &[type="reset"],
  &[type="submit"] {
    ${buttonStyles}
  }
  ${buttonStyles}
  width: ${({ fullWidth, width }) => (fullWidth ? '100%' : width ? `${width}px` : 'fit-content')};

  @media screen and (max-width: 767px) {
    max-width: 100%; white-space: normal; overflow-wrap: anywhere;
  }
`;
