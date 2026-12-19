"use client";
import Link from "next/link";
import { relativeTime } from "@/lib/data";
import type { Answer, Database, Question } from "@/lib/types";
export const id = () => Math.random().toString(36).slice(2, 9),
  status = (q: Question, answers: Answer[]) =>
    q.status === "closed"
      ? ["Closed", "closed", "✕"]
      : q.accepted
        ? ["Answer accepted", "ok", "✓"]
        : answers.length
          ? ["Under discussion", "warn", "◔"]
          : ["Open", "info", "●"];
export async function hashDemoPassword(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export function Badge({ q, answers }: { q: Question; answers: Answer[] }) {
  const [label, kind, icon] = status(q, answers);
  return (
    <span className={`badge ${kind}`}>
      <span aria-hidden="true">{icon}</span>
      {label}
    </span>
  );
}
export function QuestionCard({ q, db }: { q: Question; db: Database }) {
  const answers = db.answers.filter((a) => a.qid === q.id),
    author = db.users.find((u) => u.id === q.uid);
  return (
    <article className="card qcard">
      <div className="tags">
        <span className={`pill ${q.industry}`}>{q.industry}</span>
        <span className="muted">{q.category}</span>
        {q.urgency !== "Normal" && (
          <span className="badge warn">! {q.urgency}</span>
        )}
      </div>
      <h3>
        <Link href={`/questions/${q.id}`}>{q.title}</Link>
      </h3>
      <p className="preview">
        {q.body.slice(0, 160)}
        {q.body.length > 160 ? "…" : ""}
      </p>
      <div className="meta">
        <Link href={`/profile/${q.uid}`}>{author?.name || "Member"}</Link>
        <span>{relativeTime(q.created)}</span>
        <span>{answers.length} answers</span>
        <span>◉ Public</span>
        <Badge q={q} answers={answers} />
      </div>
    </article>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
    </div>
  );
}
