import { useState, type ChangeEvent } from "react";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { Input } from "~/components/ui";

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  autoComplete?: string;
  compact?: boolean;
}

export function PasswordInput({
  id,
  value,
  onChange,
  placeholder = "••••••••",
  autoComplete = "current-password",
  compact = false,
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="relative">
      <Input
        id={id}
        type={showPassword ? "text" : "password"}
        inputSize="md"
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className={compact ? "pr-11" : "pr-12"}
      />
      <button
        type="button"
        aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        className={`absolute ${compact ? "right-3" : "right-3.5"} top-1/2 -translate-y-1/2 text-ink-muted transition-colors hover:text-navy`}
        onClick={() => setShowPassword((v) => !v)}
      >
        {showPassword ? <IconEyeOff size={18} stroke={1.6} /> : <IconEye size={18} stroke={1.6} />}
      </button>
    </div>
  );
}
