import { forwardRef, type ButtonHTMLAttributes, type ElementType, type ReactNode } from "react";
import { LoadingContent, Spinner, StyledButton, type ButtonSize, type ButtonVariant } from "./styles";

type AccessibleIcon = { iconOnly?: false } | (
  { iconOnly: true } & ({ "aria-label": string } | { "aria-labelledby": string })
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & AccessibleIcon & {
  variant?: ButtonVariant | "black" | "outline";
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  loadingText?: string;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  // Existing callers can migrate to loading, startIcon and endIcon independently.
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  width?: number | string;
  as?: ElementType;
  href?: string | object;
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  loadingText,
  startIcon,
  endIcon,
  iconOnly = false,
  isLoading = false,
  leftIcon,
  rightIcon,
  disabled = false,
  type = "button",
  width,
  as,
  href,
  children,
  ...props
}, ref) {
  const busy = loading || isLoading;
  const blocked = disabled || busy;
  const link = Boolean(as && as !== "button");
  const palette = variant === "black" ? "primary" : variant === "outline" ? "secondary" : variant;
  const leadingIcon = startIcon ?? leftIcon;
  const trailingIcon = endIcon ?? rightIcon;
  const hidden = busy ? { opacity: 0 } : undefined;

  return (
    <StyledButton
      {...props}
      ref={ref}
      as={link && blocked ? "span" : as}
      href={link && !blocked ? href : undefined}
      type={link ? undefined : type}
      disabled={link ? undefined : blocked}
      onClick={blocked ? undefined : props.onClick}
      tabIndex={link && blocked ? -1 : props.tabIndex}
      role={link && blocked ? "link" : props.role}
      aria-disabled={link && blocked ? true : props["aria-disabled"]}
      aria-busy={busy || props["aria-busy"]}
      $variant={palette}
      $size={size}
      $fullWidth={fullWidth}
      $iconOnly={iconOnly}
      $width={width}
    >
      {leadingIcon && <span aria-hidden="true" style={hidden}>{leadingIcon}</span>}
      {children != null && <span style={hidden}>{children}</span>}
      {trailingIcon && <span aria-hidden="true" style={hidden}>{trailingIcon}</span>}
      {busy && (
        <LoadingContent aria-hidden="true">
          <Spinner />
          {loadingText && !iconOnly && <span>{loadingText}</span>}
        </LoadingContent>
      )}
    </StyledButton>
  );
});

export default Button;
