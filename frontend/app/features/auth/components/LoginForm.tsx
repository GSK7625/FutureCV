import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Field, Input } from "~/components/ui";
import { useLogin } from "~/features/auth/hooks/useLogin";
import { useUIStore } from "~/stores/useUIStore";
import { SocialLoginButtons } from "./SocialLoginButtons";
import { PasswordInput } from "./PasswordInput";

interface LoginFormProps {
  title: string;
  subtitle: string;
  idPrefix: string;
  registerPrompt: string;
  switchPrompt: string;
  switchLinkText: string;
  switchTo: string;
}

export function LoginForm({
  title,
  subtitle,
  idPrefix,
  registerPrompt,
  switchPrompt,
  switchLinkText,
  switchTo,
}: LoginFormProps) {
  const login = useLogin();
  const showToast = useUIStore((s) => s.showToast);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const validate = () => {
    const next: typeof errors = {};
    if (!email.trim()) next.email = "Vui lòng nhập email hoặc số điện thoại.";
    if (!password) next.password = "Vui lòng nhập mật khẩu.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    login.mutate(
      { email: email.trim(), password },
      { onError: (error) => showToast(error.message, "error") },
    );
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        <p className="mt-1 text-label-sm text-ink-muted">{subtitle}</p>
      </div>

      <SocialLoginButtons actionLabel="Đăng nhập" />

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <Field label="Email" htmlFor={`${idPrefix}-email`} error={errors.email} required>
          <Input
            id={`${idPrefix}-email`}
            type="email"
            inputSize="md"
            autoComplete="email"
            placeholder="Nhập email của bạn"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>

        <Field label="Mật khẩu" htmlFor={`${idPrefix}-password`} error={errors.password} required>
          <PasswordInput
            id={`${idPrefix}-password`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>

        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-label-sm font-semibold text-navy hover:underline">
            Quên mật khẩu?
          </Link>
        </div>

        <button
          type="submit"
          disabled={login.isPending}
          className="mt-1 flex h-10 w-full items-center justify-center rounded-default bg-navy px-4 font-bold !text-white shadow-sm transition-all hover:bg-navy-secondary active:scale-[0.98] disabled:opacity-50"
        >
          <span className="font-bold !text-white">
            {login.isPending ? "Đang đăng nhập..." : "Đăng nhập"}
          </span>
        </button>
      </form>

      <div className="mt-5 space-y-3 text-center text-label-sm">
        <p className="text-ink-variant">
          {registerPrompt}{" "}
          <Link to="/register" className="font-semibold text-navy underline decoration-gold hover:text-gold">
            Đăng ký ngay
          </Link>
        </p>
        <p className="text-ink-muted">
          {switchPrompt}{" "}
          <Link to={switchTo} className="font-semibold text-navy hover:underline">
            {switchLinkText}
          </Link>
        </p>
      </div>
    </div>
  );
}
