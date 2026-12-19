"use client";
/* eslint-disable @next/next/no-img-element -- Comment photos are served directly from the Supabase Storage CDN. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { relativeTime } from "@/lib/data";
import { errorMessage, photoValidationError } from "@/lib/repository";
import type {
  Comment,
  Database,
  Industry,
  Question,
  Taxonomy,
  ToastKind,
  User,
} from "@/lib/types";
import { useApp } from "./AppShell";
import { Badge, Field } from "./Shared";
export function AskPage({
  me,
  db,
  taxonomy,
  addQuestion,
  toast,
  goLogin,
}: {
  me: User | null;
  db: Database;
  taxonomy: Taxonomy;
  addQuestion: (
    q: Pick<
      Question,
      "industry" | "category" | "title" | "body" | "tags" | "urgency"
    >,
  ) => Promise<string>;
  toast: (s: string, kind?: ToastKind) => void;
  goLogin: () => void;
}) {
  const router = useRouter(),
    [industry, setIndustry] = useState<Industry | "">(""),
    [title, setTitle] = useState(""),
    [busy, setBusy] = useState(false);
  if (!me)
    return (
      <div className="narrow card">
        <h2>Log in to ask a question</h2>
        <p className="muted">
          Anyone can read public questions. Members can ask and contribute.
        </p>
        <button className="btn" onClick={goLogin}>
          Log in
        </button>
      </div>
    );
  const similar = title
    .trim()
    .split(/\W+/)
    .filter((w) => w.length > 3);
  const hits =
    similar.length > 1
      ? db.questions
          .filter(
            (q) =>
              similar.filter((w) =>
                q.title.toLowerCase().includes(w.toLowerCase()),
              ).length >= 2,
          )
          .slice(0, 3)
      : [];
  return (
    <div className="narrow">
      <p className="eyebrow">Ask the community</p>
      <h1>Ask a question</h1>
      <div className="callout priv">
        <b>Confidentiality reminder.</b> Do not publish personal, customer or
        company-confidential information. This question will be public.
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget),
            category = String(fd.get("category")),
            body = String(fd.get("body")).trim(),
            tags = String(fd.get("tags"))
              .split(",")
              .map((x) => x.trim().replace(/^#/, ""))
              .filter(Boolean)
              .slice(0, 6),
            files = fd
              .getAll("files")
              .filter((f): f is File => f instanceof File && f.size > 0);
          if (!industry || !category) {
            toast("Select an industry and a technical category.", "error");
            return;
          }
          if (title.trim().length < 10) {
            toast("Write a title of at least 10 characters.", "error");
            return;
          }
          if (body.length < 20) {
            toast(
              "Add more detail (at least 20 characters) so others can help.",
              "error",
            );
            return;
          }
          if (files.length > 3 || files.some((f) => f.size > 5e6)) {
            toast("Attach up to 3 files of 5 MB or less.", "error");
            return;
          }
          if (!fd.get("confirm")) {
            toast(
              "Please confirm the question has no confidential information.",
              "error",
            );
            return;
          }
          if (files.length) {
            toast(
              "File uploads will be available after Supabase Storage is configured.",
              "error",
            );
            return;
          }
          const question = {
            industry: industry as Industry,
            category,
            title: title.trim(),
            body,
            tags,
            urgency: String(fd.get("urgency")),
          };
          setBusy(true);
          try {
            const questionId = await addQuestion(question);
            toast("Question published.");
            router.push(`/questions/${questionId}`);
          } catch (cause) {
            toast(errorMessage(cause), "error");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Industry">
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value as Industry)}
            required
          >
            <option value="">Select industry</option>
            {taxonomy.industries.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Technical category">
          <select name="category" required disabled={!industry}>
            <option value="">Select category</option>
            {industry &&
              (taxonomy.categories[industry] ?? []).map((x) => (
                <option key={x}>{x}</option>
              ))}
          </select>
        </Field>
        <Field label="Question title">
          <input
            maxLength={150}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Describe the issue in one line"
          />
          <small>{title.length}/150</small>
          {hits.length > 0 && (
            <div className="callout related-callout">
              <b>Similar questions already exist:</b>
              {hits.map((q) => (
                <div key={q.id}>
                  <Link href={`/questions/${q.id}`}>{q.title}</Link>
                </div>
              ))}
            </div>
          )}
        </Field>
        <Field label="Details">
          <textarea
            name="body"
            placeholder="Context, what you observed, what you have tried and what help you expect"
            required
          />
        </Field>
        <Field label="Tags">
          <input
            name="tags"
            placeholder="e.g. reactive dye, cotton, levelness"
          />
          <small>
            Separate with commas. Materials, processes, defects, methods or
            standards.
          </small>
        </Field>
        <Field label="Urgency">
          <select name="urgency">
            <option>Normal</option>
            <option>Urgent</option>
            <option>Critical</option>
          </select>
          <small>Urgency does not guarantee a response.</small>
        </Field>
        <Field label="Attachments (optional)">
          <input
            className="file-input"
            type="file"
            name="files"
            multiple
            accept=".jpg,.jpeg,.png,.pdf,.docx,.xlsx"
            disabled
          />
          <small>
            File storage is not enabled yet. Configure a private Supabase
            Storage bucket and scanning before accepting uploads.
          </small>
        </Field>
        <label className="row confidentiality-row">
          <input type="checkbox" name="confirm" />
          <span>I confirm this question has no confidential information.</span>
        </label>
        <div className="row">
          <button className="btn" disabled={busy}>
            {busy ? "Publishing…" : "Publish question"}
          </button>
          <Link className="btn ghost" href="/">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

export function QuestionDetail({
  qid,
  db,
  me,
  toast,
  addAnswer,
  goLogin,
}: {
  qid: string;
  db: Database;
  me: User | null;
  toast: (s: string, kind?: ToastKind) => void;
  addAnswer: (questionId: string, body: string) => Promise<void>;
  goLogin: () => void;
}) {
  const {
    addComment,
    editComment,
    deleteComment,
    confirm,
    toggleHelpful,
    acceptAnswer,
    setQuestionStatus,
    reportContent,
  } = useApp();
  const q = db.questions.find((x) => x.id === qid),
    [busy, setBusy] = useState(false),
    [replyTarget, setReplyTarget] = useState<string | null>(null),
    [editingComment, setEditingComment] = useState<string | null>(null);
  if (!q)
    return (
      <div className="card">
        <h1>Question not found</h1>
        <Link href="/">Back to forum</Link>
      </div>
    );
  const own = me?.id === q.uid,
    answers = db.answers
      .filter((a) => a.qid === qid)
      .sort(
        (a, b) =>
          Number(b.id === q.accepted) - Number(a.id === q.accepted) ||
          b.likes.length - a.likes.length ||
          a.created - b.created,
      ),
    author = db.users.find((u) => u.id === q.uid);
  const report = async (kind: string, target: string) => {
    if (!me) {
      goLogin();
      return;
    }
    if (
      await confirm({
        title: "Report this content?",
        message: "Our moderators will review this report.",
        confirmLabel: "Report",
        intent: "warning",
      })
    ) {
      try {
        await reportContent(kind, target);
        toast("Thank you. Moderators will review this report.");
      } catch (cause) {
        toast(errorMessage(cause), "error");
      }
    }
  };
  return (
    <div className="layout">
      <section className="main-col">
        <p>
          <Link href="/">← All questions</Link>
        </p>
        <article className="card">
          <div className="tags">
            <span className={`pill ${q.industry}`}>{q.industry}</span>
            <span className="muted">{q.category}</span>
            <Badge q={q} answers={answers} />
            <span className="badge info">◉ Public</span>
          </div>
          <h1 className="detail-title">{q.title}</h1>
          <p className="answer-body">{q.body}</p>
          <div className="tags">
            {q.tags.map((t) => (
              <span className="tag" key={t}>
                #{t}
              </span>
            ))}
          </div>
          {q.files.length > 0 && (
            <p className="hint">
              Attachments: {q.files.join(", ")} (names only in this prototype)
            </p>
          )}
          <div className="meta">
            <Link href={`/profile/${q.uid}`}>{author?.name}</Link>
            <span>{relativeTime(q.created)}</span>
            <span>Urgency: {q.urgency}</span>
          </div>
          <div className="row question-actions">
            {own && (
              <button
                className="btn ghost sm"
                onClick={async () => {
                  if (
                    q.status !== "closed" &&
                    !(await confirm({
                      title: "Close this question?",
                      message: "No new answers will be accepted until it is reopened.",
                      confirmLabel: "Close question",
                      intent: "warning",
                    }))
                  )
                    return;
                  try {
                    await setQuestionStatus(
                      q.id,
                      q.status === "closed" ? "open" : "closed",
                    );
                    toast(
                      q.status === "closed"
                        ? "Question reopened."
                        : "Question closed.",
                    );
                  } catch (cause) {
                    toast(errorMessage(cause), "error");
                  }
                }}
              >
                {q.status === "closed" ? "Reopen" : "Close question"}
              </button>
            )}
            <button
              className="btn ghost sm"
              onClick={() => report("question", q.id)}
            >
              Report
            </button>
          </div>
        </article>
        <h2 className="section-title">
          {answers.length} {answers.length === 1 ? "answer" : "answers"}
        </h2>
        {answers.map((a) => {
          const u = db.users.find((x) => x.id === a.uid),
            accepted = q.accepted === a.id,
            liked = !!me && a.likes.includes(me.id);
          const commentsByParent = new Map<string | null, Comment[]>();
          for (const comment of a.comments) {
            const siblings = commentsByParent.get(comment.parentId) ?? [];
            siblings.push(comment);
            commentsByParent.set(comment.parentId, siblings);
          }
          const renderComment = (comment: Comment): React.ReactNode => {
            const commentAuthor = db.users.find((x) => x.id === comment.uid);
            const canManage = me?.id === comment.uid && !comment.deleted;
            return (
              <div className="comment-thread" key={comment.id}>
                <div className={`comment ${comment.deleted ? "deleted-comment" : ""}`}>
                  <div className="comment-heading">
                    {comment.deleted ? (
                      <span>[deleted]</span>
                    ) : (
                      <Link href={`/profile/${comment.uid}`}>
                        {commentAuthor?.name ?? "EXPRT member"}
                      </Link>
                    )}
                    <small>
                      {relativeTime(comment.t)}
                      {comment.edited && !comment.deleted ? " · edited" : ""}
                    </small>
                  </div>
                  {!comment.deleted && <p>{comment.body}</p>}
                  {comment.imageUrl && (
                    <a
                      href={comment.imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open attached comment photo"
                    >
                      <img
                        className="comment-photo"
                        src={comment.imageUrl}
                        alt={`Photo attached by ${commentAuthor?.name ?? "EXPRT member"}`}
                      />
                    </a>
                  )}
                  <div className="comment-actions">
                    {canManage && (
                      <>
                        <button
                          className="comment-reply"
                          type="button"
                          onClick={() =>
                            setEditingComment(
                              editingComment === comment.id ? null : comment.id,
                            )
                          }
                        >
                          Edit
                        </button>
                        <button
                          className="comment-reply comment-delete"
                          type="button"
                          onClick={async () => {
                            if (!(await confirm({
                                title: "Delete this comment?",
                                message: "The comment will be removed, but replies will remain in the thread.",
                                confirmLabel: "Delete comment",
                                intent: "danger",
                              }))) {
                              return;
                            }
                            try {
                              await deleteComment(comment.id);
                              toast("Comment deleted.");
                            } catch (cause) {
                              toast(errorMessage(cause), "error");
                            }
                          }}
                        >
                          Delete
                        </button>
                      </>
                    )}
                    {me && q.status !== "closed" && (
                      <button
                        className="comment-reply"
                        type="button"
                        onClick={() =>
                          setReplyTarget(
                            replyTarget === comment.id ? null : comment.id,
                          )
                        }
                      >
                        Reply
                      </button>
                    )}
                  </div>
                </div>
                {editingComment === comment.id && canManage && (
                  <form
                    className="comment-edit-form"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      const form = event.currentTarget;
                      const values = new FormData(form);
                      const body = String(values.get("body")).trim();
                      const file = values.get("photo");
                      const photo =
                        file instanceof File && file.size > 0 ? file : null;
                      if (!body) {
                        toast("Enter a comment before saving.", "error");
                        return;
                      }
                      if (photo) {
                        const message = photoValidationError(photo);
                        if (message) {
                          toast(message, "error");
                          return;
                        }
                      }
                      try {
                        await editComment(
                          comment.id,
                          body,
                          photo,
                          !!values.get("removePhoto"),
                        );
                        setEditingComment(null);
                        toast("Comment updated.");
                      } catch (cause) {
                        toast(errorMessage(cause), "error");
                      }
                    }}
                  >
                    <textarea
                      name="body"
                      aria-label="Edit comment"
                      defaultValue={comment.body}
                      maxLength={300}
                      required
                    />
                    {comment.imageUrl && (
                      <label className="row comment-photo-remove">
                        <input type="checkbox" name="removePhoto" />
                        Remove current photo
                      </label>
                    )}
                    <label className="comment-photo-picker">
                      <span>
                        {comment.imageUrl ? "Replace photo" : "Attach photo"}
                      </span>
                      <input
                        aria-label="Choose a replacement comment photo"
                        type="file"
                        name="photo"
                        accept="image/jpeg,image/png,image/webp"
                      />
                    </label>
                    <small>
                      Leave the photo blank to keep the current one.
                    </small>
                    <div className="row">
                      <button className="btn ghost sm">Save changes</button>
                      <button
                        className="btn ghost sm"
                        type="button"
                        onClick={() => setEditingComment(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
                {replyTarget === comment.id && me && q.status !== "closed" && (
                  <form
                    className="row comment-reply-form"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      const form = event.currentTarget;
                      const input = form.elements.namedItem(
                        "reply",
                      ) as HTMLInputElement;
                      const photoInput = form.elements.namedItem(
                        "photo",
                      ) as HTMLInputElement;
                      const photo = photoInput.files?.[0] ?? null;
                      const body = input.value.trim();
                      if (!body) {
                        toast("Enter a reply before posting.", "error");
                        return;
                      }
                      if (photo) {
                        const message = photoValidationError(photo);
                        if (message) {
                          toast(message, "error");
                          return;
                        }
                      }
                      try {
                        await addComment(a.id, body, comment.id, photo);
                        setReplyTarget(null);
                        toast("Reply added.");
                      } catch (cause) {
                        toast(errorMessage(cause), "error");
                      }
                    }}
                  >
                    <input
                      aria-label={`Reply to ${commentAuthor?.name ?? "comment"}`}
                      name="reply"
                      placeholder={`Reply to ${commentAuthor?.name ?? "this comment"}`}
                      maxLength={300}
                      required
                    />
                    <label className="comment-photo-picker">
                      <span>Attach photo</span>
                      <input
                        aria-label="Attach a photo to your reply"
                        type="file"
                        name="photo"
                        accept="image/jpeg,image/png,image/webp"
                      />
                    </label>
                    <button className="btn ghost sm">Reply</button>
                    <button
                      className="btn ghost sm"
                      type="button"
                      onClick={() => setReplyTarget(null)}
                    >
                      Cancel
                    </button>
                  </form>
                )}
                {(commentsByParent.get(comment.id) ?? []).length > 0 && (
                  <div className="comment-children">
                    {(commentsByParent.get(comment.id) ?? []).map(renderComment)}
                  </div>
                )}
              </div>
            );
          };
          return (
            <article
              className={`card answer ${accepted ? "accepted" : ""}`}
              key={a.id}
            >
              <div className="meta">
                <Link href={`/profile/${a.uid}`}>{u?.name}</Link>
                <span>{u?.designation}</span>
                <span>{relativeTime(a.created)}</span>
                {accepted && (
                  <span className="badge ok">✓ Accepted answer</span>
                )}
              </div>
              <p className="answer-body">{a.body}</p>
              <div className="row">
                <button
                  className={`btn ghost sm ${liked ? "on" : ""}`}
                  aria-pressed={liked}
                  onClick={async () => {
                    if (!me) {
                      goLogin();
                      return;
                    }
                    if (a.uid === me.id) {
                      toast("You cannot mark your own answer as helpful.", "warning");
                      return;
                    }
                    try {
                      await toggleHelpful(a.id);
                    } catch (cause) {
                      toast(errorMessage(cause), "error");
                    }
                  }}
                >
                  ▲ Helpful ({a.likes.length})
                </button>
                {own && q.status !== "closed" && !accepted && (
                  <button
                    className="btn sm"
                    onClick={async () => {
                      try {
                        await acceptAnswer(q.id, a.id);
                        toast("Answer accepted.");
                      } catch (cause) {
                        toast(errorMessage(cause), "error");
                      }
                    }}
                  >
                    Accept as best answer
                  </button>
                )}
                <button
                  className="btn ghost sm"
                  onClick={() => report("answer", a.id)}
                >
                  Report
                </button>
              </div>
              <div className="comments">
                {(commentsByParent.get(null) ?? []).map(renderComment)}
                {me && q.status !== "closed" && (
                  <form
                    className="row"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = e.currentTarget,
                        input = f.elements.namedItem(
                          "comment",
                        ) as HTMLInputElement,
                        photoInput = f.elements.namedItem(
                          "photo",
                        ) as HTMLInputElement,
                        photo = photoInput.files?.[0] ?? null,
                        body = input.value.trim();
                      if (!body) {
                        toast("Enter a comment before posting.", "error");
                        return;
                      }
                      if (photo) {
                        const message = photoValidationError(photo);
                        if (message) {
                          toast(message, "error");
                          return;
                        }
                      }
                      try {
                        await addComment(a.id, body, null, photo);
                        f.reset();
                      } catch (cause) {
                        toast(errorMessage(cause), "error");
                      }
                    }}
                  >
                    <input
                      aria-label="Add a comment"
                      name="comment"
                      placeholder="Add a comment"
                      maxLength={300}
                      required
                    />
                    <label className="comment-photo-picker">
                      <span>Attach photo</span>
                      <input
                        aria-label="Attach a photo to your comment"
                        type="file"
                        name="photo"
                        accept="image/jpeg,image/png,image/webp"
                      />
                    </label>
                    <small className="comment-photo-hint">
                      JPG, PNG, or WebP, up to 5 MB.
                    </small>
                    <button className="btn ghost sm">Comment</button>
                  </form>
                )}
              </div>
            </article>
          );
        })}
        {q.status === "closed" ? (
          <div className="callout">
            This question is closed. New answers are not accepted.
          </div>
        ) : (
          <div className="card">
            <h3>Your answer</h3>
            {me ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget,
                    body = (
                      f.elements.namedItem("answer") as HTMLTextAreaElement
                    ).value.trim();
                  if (!body) {
                    toast("Enter an answer before posting.", "error");
                    return;
                  }
                  setBusy(true);
                  try {
                    await addAnswer(q.id, body);
                    toast("Answer posted.");
                    f.reset();
                  } catch (cause) {
                    toast(errorMessage(cause), "error");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Field label="Share your experience">
                  <textarea
                    name="answer"
                    placeholder="Share what worked, with steps or references where possible."
                    required
                    minLength={1}
                  />
                </Field>
                <button className="btn" disabled={busy}>
                  {busy ? "Posting…" : "Post answer"}
                </button>
              </form>
            ) : (
              <>
                <p className="muted">
                  Log in to answer. Anyone can read public questions.
                </p>
                <button className="btn" onClick={goLogin}>
                  Log in to answer
                </button>
              </>
            )}
          </div>
        )}
      </section>
      <aside>
        <div className="card">
          <h3>Accepted answer history</h3>
          {q.events.length ? (
            q.events.map((ev, i) => (
              <p className="hint" key={i}>
                {relativeTime(ev.t)}: answer by{" "}
                {db.users.find(
                  (u) => u.id === db.answers.find((a) => a.id === ev.aid)?.uid,
                )?.name || "member"}{" "}
                accepted
              </p>
            ))
          ) : (
            <p className="hint">No answer accepted yet.</p>
          )}
        </div>
        <div className="callout">
          Answers are community advice, not formal certification. Check
          safety-critical decisions with competent professionals.
        </div>
      </aside>
    </div>
  );
}
