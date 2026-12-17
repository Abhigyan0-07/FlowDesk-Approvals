"use client";
import { useForm } from "react-hook-form";
import { Brand, api } from "../shared";
import { ArrowRight } from "lucide-react";
export default function Login() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { isSubmitting, errors },
  } = useForm<{ email: string; password: string }>();
  return (
    <main className="login">
      <form
        className="panel stack"
        onSubmit={handleSubmit(async (body) => {
          try {
            await api("login", body);
            location.replace("/desk");
          } catch (e) {
            setError("root", { message: (e as Error).message });
          }
        })}
      >
        <Brand />
        <div>
          <h1>Welcome back</h1>
          <p>Sign in to your request workspace.</p>
        </div>
        <label>
          Email address
          <input
            type="email"
            required
            autoComplete="email"
            {...register("email")}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            autoComplete="current-password"
            {...register("password")}
          />
        </label>
        {errors.root && <p role="alert">{errors.root.message}</p>}
        <button disabled={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"} <ArrowRight />
        </button>
      </form>
    </main>
  );
}
