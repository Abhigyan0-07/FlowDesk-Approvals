"use client";
import { useForm } from "react-hook-form";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "../shared";
import { draft } from "@/domain/workflow";
export default function Editor({ done }: { done: () => Promise<void> }) {
  const { register, handleSubmit, reset } = useForm<{
    title: string;
    description: string;
  }>();
  const [prompt, type] = useState(""),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  async function run(fn: () => Promise<void>) {
    lock(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <details className="ai">
        <summary>
          <Sparkles />
          Draft with AI
        </summary>
        <textarea
          aria-label="Describe your request"
          placeholder="What do you need and why?"
          maxLength={4000}
          value={prompt}
          onChange={(e) => type(e.target.value)}
        />
        <p>Sent to the AI provider. Generating replaces both fields below.</p>
        <button
          disabled={busy || prompt.trim().length < 3}
          onClick={() =>
            run(async () => reset(await api("extract", { prompt })))
          }
        >
          {busy ? "Working…" : "Generate draft"}
        </button>
      </details>
      <form
        className="stack"
        onSubmit={handleSubmit((values) =>
          run(async () => {
            if (!draft.safeParse(values).success)
              throw Error("Enter a title and description.");
            await api("requests", values);
            await done();
          }),
        )}
      >
        <label>
          Title
          <input required maxLength={150} {...register("title")} />
        </label>
        <label>
          Description
          <textarea
            required
            rows={5}
            maxLength={5000}
            {...register("description")}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>Save draft</button>
      </form>
    </>
  );
}
