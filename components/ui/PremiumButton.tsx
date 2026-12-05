import React from "react";
import { Loader2 } from "lucide-react";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "@/components/ui/buttonStyles";

interface PremiumButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  fullWidth?: boolean;
}

/** Button with a built-in loading state. Shares styles with every other button. */
const PremiumButton = React.forwardRef<HTMLButtonElement, PremiumButtonProps>(
  ({ variant = "primary", size = "md", isLoading = false, fullWidth = false, className = "", children, disabled, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={isLoading || disabled}
      aria-busy={isLoading || undefined}
      className={buttonClasses(variant, size, `${fullWidth ? "w-full" : ""} ${className}`)}
      {...props}
    >
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  ),
);

PremiumButton.displayName = "PremiumButton";

export default PremiumButton;
