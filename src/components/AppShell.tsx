"use client";
/* eslint-disable @next/next/no-img-element -- Profile photos are served directly from the Supabase Storage CDN. */

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { User as AuthUser } from "@supabase/supabase-js";
import type {
  Database,
  Question,
  Taxonomy,
  ToastKind,
  User,
} from "@/lib/types";
import { initials } from "@/lib/data";
import { createClient } from "@/lib/supabase/client";
import {
  createQuestion as insertQuestion,
  errorMessage,
  loadCommunity,
  removeCommunityPhoto,
  saveProfile as updateProfile,
  saveProfilePhoto as updateProfilePhoto,
  uploadCommentPhoto,
} from "@/lib/repository";

type NoticeKind = ToastKind;
type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  intent?: "warning" | "danger";
};
type PendingConfirmation = ConfirmOptions & { resolve: (confirmed: boolean) => void };
let nextNoticeId = 0;

type ContextValue = {
  db: Database;
  me: User | null;
  taxonomy: Taxonomy;
  ready: boolean;
  dataError: string;
  toast: (message: string, kind?: NoticeKind) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  refresh: () => Promise<void>;
  saveProfile: (
    profile: Pick<
      User,
      "name" | "designation" | "org" | "bio" | "industries" | "skills"
    >,
  ) => Promise<void>;
  saveAvatar: (file: File) => Promise<void>;
  addQuestion: (
    question: Pick<
      Question,
      "industry" | "category" | "title" | "body" | "tags" | "urgency"
    >,
  ) => Promise<string>;
  addAnswer: (questionId: string, body: string) => Promise<void>;
  addComment: (
    answerId: string,
    body: string,
    parentCommentId?: string | null,
    photo?: File | null,
  ) => Promise<void>;
  editComment: (
    commentId: string,
    body: string,
    photo?: File | null,
    removePhoto?: boolean,
  ) => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;
  toggleHelpful: (answerId: string) => Promise<void>;
  acceptAnswer: (questionId: string, answerId: string) => Promise<void>;
  setQuestionStatus: (
    questionId: string,
    status: "open" | "closed",
  ) => Promise<void>;
  reportContent: (kind: string, targetId: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
};
const Context = createContext<ContextValue | null>(null);
export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error("useApp must be used inside AppShell");
  return value;
}

function QuestionSearch({ questions }: { questions: Question[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const term = query.trim().toLocaleLowerCase();
  const words = (value: string) =>
    value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const suggestions = useMemo(() => {
    if (term.length < 2) return [];
    return questions
      .map((question) => {
        const title = question.title.toLocaleLowerCase();
        const metadataWords = words(
          [question.category, question.industry, ...question.tags].join(" "),
        );
        const titleWords = words(title);
        const score = title.startsWith(term)
          ? 5
          : title.includes(term)
            ? 4
            : titleWords.some((word) => word.startsWith(term))
              ? 3
              : metadataWords.some((word) => word.startsWith(term))
                ? 2
                : 0;
        return { question, score };
      })
      .filter(({ score }) => score > 0)
      .sort(
        (a, b) =>
          b.score - a.score || b.question.created - a.question.created,
      )
      .slice(0, 6)
      .map(({ question }) => question);
  }, [questions, term]);
  const showSuggestions = focused && term.length >= 2 && suggestions.length > 0;

  return (
    <form
      className="search"
      action="/"
      method="get"
      role="search"
      autoComplete="off"
      onSubmit={(event) => {
        if (activeIndex >= 0 && suggestions[activeIndex]) {
          event.preventDefault();
          router.push(`/questions/${suggestions[activeIndex].id}`);
          setFocused(false);
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
          setActiveIndex(-1);
        }
      }}
    >
      <div className="search-autocomplete">
        <input
          name="q"
          type="text"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={query}
          placeholder="Search questions, tags, categories"
          aria-label="Search questions"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showSuggestions}
          aria-controls="question-search-suggestions"
          aria-activedescendant={
            activeIndex >= 0 ? `question-suggestion-${activeIndex}` : undefined
          }
          onFocus={() => setFocused(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(-1);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && suggestions.length) {
              event.preventDefault();
              setActiveIndex((index) => (index + 1) % suggestions.length);
            } else if (event.key === "ArrowUp" && suggestions.length) {
              event.preventDefault();
              setActiveIndex((index) =>
                index <= 0 ? suggestions.length - 1 : index - 1,
              );
            } else if (event.key === "Escape") {
              setFocused(false);
              setActiveIndex(-1);
            }
          }}
        />
        {showSuggestions && (
          <div
            className="search-suggestions"
            id="question-search-suggestions"
            role="listbox"
            aria-label="Question suggestions"
          >
            {suggestions.map((question, index) => (
              <Link
                className={`search-suggestion ${activeIndex === index ? "active" : ""}`}
                id={`question-suggestion-${index}`}
                key={question.id}
                href={`/questions/${question.id}`}
                role="option"
                aria-selected={activeIndex === index}
                onClick={() => setFocused(false)}
              >
                <span className="search-suggestion-icon" aria-hidden="true">
                  ↗
                </span>
                <span className="search-suggestion-copy">
                  <b>{question.title}</b>
                  <small>
                    {question.industry} · {question.category}
                  </small>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
      <button className="btn sm" type="submit">
        Search
      </button>
    </form>
  );
}

export function AppShell({
  children,
  initialDb,
  initialTaxonomy,
  initialError,
}: {
  children: React.ReactNode;
  initialDb: Database;
  initialTaxonomy: Taxonomy;
  initialError: string;
}) {
  const client = useMemo(() => createClient(), []);
  const [db, setDb] = useState<Database>(initialDb);
  const [taxonomy, setTaxonomy] = useState<Taxonomy>(initialTaxonomy);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(true);
  const initialConnectionError =
    initialError ||
    (client
      ? ""
      : "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to frontend/.env.local to connect the app.");
  const [dataError, setDataError] = useState(initialConnectionError);
  const [notice, setNotice] = useState<{
    id: number;
    message: string;
    kind: NoticeKind;
  } | null>(
    initialConnectionError
      ? { id: 0, message: initialConnectionError, kind: "error" }
      : null,
  );
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);
  const toast = useCallback((text: string, kind: NoticeKind = "success") => {
    const id = ++nextNoticeId;
    setNotice({ id, message: text, kind });
    setTimeout(
      () => setNotice((current) => (current?.id === id ? null : current)),
      kind === "error" ? 7000 : kind === "warning" ? 5500 : 3500,
    );
  }, []);
  const load = useCallback(
    async (user: AuthUser | null) => {
      if (!client) {
        setDataError(
          "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to frontend/.env.local to connect the app.",
        );
        toast(
          "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to frontend/.env.local to connect the app.",
          "error",
        );
        setReady(true);
        return;
      }
      try {
        const result = await loadCommunity(client, user);
        setDb(result.db);
        setTaxonomy(result.taxonomy);
        setDataError("");
        setNotice((current) =>
          current?.message === initialError ? null : current,
        );
      } catch (error) {
        setDataError(errorMessage(error));
        toast(errorMessage(error), "error");
      } finally {
        setReady(true);
      }
    },
    [client, initialError, toast],
  );
  useEffect(() => {
    let active = true;
    if (!client) {
      return () => {
        active = false;
      };
    }
    void client.auth.getUser().then(({ data }) => {
      if (!active) return;
      setAuthUser(data.user);
      queueMicrotask(() => void load(data.user));
    });
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setAuthUser(session?.user ?? null);
      queueMicrotask(() => void load(session?.user ?? null));
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client, load]);
  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        const pending = { ...options, resolve };
        setConfirmation(pending);
      }),
    [],
  );
  const resolveConfirmation = useCallback((confirmed: boolean) => {
    const pending = confirmation;
    if (!pending) return;
    setConfirmation(null);
    pending.resolve(confirmed);
  }, [confirmation]);
  useEffect(() => {
    if (!confirmation) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") resolveConfirmation(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmation, resolveConfirmation]);
  const refresh = useCallback(async () => {
    if (!client) throw new Error("Supabase is not configured.");
    await load(authUser);
  }, [client, authUser, load]);
  const value = useMemo<ContextValue>(() => {
    const requireClient = () => {
      if (!client)
        throw new Error(
          "Supabase is not configured. Add the project URL and publishable key first.",
        );
      return client;
    };
    const requireUser = () => {
      if (!authUser) throw new Error("Please log in to continue.");
      return authUser;
    };
    return {
      db,
      me: db.users.find((user) => user.id === authUser?.id) ?? null,
      taxonomy,
      ready,
      dataError,
      toast,
      confirm,
      refresh,
      saveProfile: async (profile) => {
        const user = requireUser();
        await updateProfile(requireClient(), user.id, profile);
        await load(user);
      },
      saveAvatar: async (file) => {
        const user = requireUser();
        await updateProfilePhoto(requireClient(), user.id, file);
        await load(user);
      },
      addQuestion: async (question) => {
        const user = requireUser();
        const questionId = await insertQuestion(
          requireClient(),
          user.id,
          question,
        );
        await load(user);
        return questionId;
      },
      addAnswer: async (questionId, body) => {
        const user = requireUser();
        const { error } = await requireClient()
          .from("answers")
          .insert({ question_id: questionId, author_id: user.id, body });
        if (error) throw error;
        await load(user);
      },
      addComment: async (
        answerId,
        body,
        parentCommentId = null,
        photo = null,
      ) => {
        const user = requireUser();
        const api = requireClient();
        const imagePath = photo
          ? await uploadCommentPhoto(api, user.id, photo)
          : null;
        const { error } = await api.from("comments").insert({
          answer_id: answerId,
          parent_comment_id: parentCommentId,
          author_id: user.id,
          body,
          image_path: imagePath,
        });
        if (error) {
          if (imagePath) await removeCommunityPhoto(api, imagePath);
          throw error;
        }
        await load(user);
      },
      toggleHelpful: async (answerId) => {
        const user = requireUser(),
          api = requireClient();
        const { data, error } = await api
          .from("answer_reactions")
          .select("answer_id")
          .eq("answer_id", answerId)
          .eq("user_id", user.id)
          .eq("reaction", "helpful")
          .maybeSingle();
        if (error) throw error;
        const result = data
          ? await api
              .from("answer_reactions")
              .delete()
              .eq("answer_id", answerId)
              .eq("user_id", user.id)
              .eq("reaction", "helpful")
          : await api.from("answer_reactions").insert({
              answer_id: answerId,
              user_id: user.id,
              reaction: "helpful",
            });
        if (result.error) throw result.error;
        await load(user);
      },
      acceptAnswer: async (questionId, answerId) => {
        const user = requireUser(),
          { error } = await requireClient().rpc("accept_question_answer", {
            p_question_id: questionId,
            p_answer_id: answerId,
          });
        if (error) throw error;
        await load(user);
      },
      editComment: async (commentId, body, photo = null, removePhoto = false) => {
        const user = requireUser();
        const api = requireClient();
        const { data: current, error: currentError } = await api
          .from("comments")
          .select("image_path")
          .eq("id", commentId)
          .eq("author_id", user.id)
          .is("deleted_at", null)
          .single();
        if (currentError) throw currentError;
        if (!current) throw new Error("Comment not found or already deleted.");

        const changes: { body: string; image_path?: string | null } = { body };
        const newImagePath = photo
          ? await uploadCommentPhoto(api, user.id, photo)
          : removePhoto
            ? null
            : undefined;
        if (newImagePath !== undefined) changes.image_path = newImagePath;

        const { data, error } = await api
          .from("comments")
          .update(changes)
          .eq("id", commentId)
          .eq("author_id", user.id)
          .is("deleted_at", null)
          .select("id")
          .maybeSingle();
        if (error || !data) {
          if (photo && newImagePath) {
            try {
              await removeCommunityPhoto(api, newImagePath);
            } catch {
              toast("The new photo could not be attached; cleanup also failed.", "warning");
            }
          }
          if (error) throw error;
          throw new Error("Comment not found or already deleted.");
        }

        if (
          current.image_path &&
          newImagePath !== undefined &&
          current.image_path !== newImagePath
        ) {
          try {
            await removeCommunityPhoto(api, current.image_path);
          } catch {
            toast("Comment updated, but its previous photo could not be removed.", "warning");
          }
        }
        await load(user);
      },
      deleteComment: async (commentId) => {
        const user = requireUser();
        const api = requireClient();
        const { data: current, error: currentError } = await api
          .from("comments")
          .select("image_path")
          .eq("id", commentId)
          .eq("author_id", user.id)
          .is("deleted_at", null)
          .single();
        if (currentError) throw currentError;
        if (!current) throw new Error("Comment not found or already deleted.");
        const { data, error } = await api
          .from("comments")
          .update({ deleted_at: new Date().toISOString() })
          .eq("id", commentId)
          .eq("author_id", user.id)
          .is("deleted_at", null)
          .select("id")
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("Comment not found or already deleted.");
        if (current.image_path) {
          try {
            await removeCommunityPhoto(api, current.image_path);
          } catch {
            toast("Comment deleted, but its photo could not be removed.", "warning");
          }
        }
        await load(user);
      },
      setQuestionStatus: async (questionId, status) => {
        const user = requireUser(),
          { error } = await requireClient()
            .from("questions")
            .update({ status, updated_at: new Date().toISOString() })
            .eq("id", questionId);
        if (error) throw error;
        await load(user);
      },
      reportContent: async (kind, targetId) => {
        const user = requireUser(),
          { error } = await requireClient().from("reports").insert({
            reporter_id: user.id,
            target_kind: kind,
            target_id: targetId,
          });
        if (error) throw error;
      },
      signIn: async (email, password) => {
        const { error } = await requireClient().auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      },
      signUp: async (name, email, password) => {
        const { data, error } = await requireClient().auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: name,
              consent_accepted_at: new Date().toISOString(),
              consent_version: "phase-1-prototype",
            },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/profile/setup`,
          },
        });
        if (error) throw error;
        if (data.session) {
          setAuthUser(data.user);
          await load(data.user);
          return false;
        }
        return true;
      },
      signOut: async () => {
        const { error } = await requireClient().auth.signOut();
        if (error) throw error;
      },
    };
  }, [db, authUser, taxonomy, ready, dataError, toast, confirm, refresh, load, client]);
  return (
    <Context.Provider value={value}>
      <header className="top">
        <div className="wrap bar">
          <Link className="brand" href="/" aria-label="EXPRT home">
            <span className="mark" />
            <b>EXPRT</b>
            <small>Experts United</small>
          </Link>
          <QuestionSearch questions={db.questions} />
          <nav className="nav" aria-label="Account">
            {value.me ? (
              <>
                <Link href={`/profile/${value.me.id}`} className="who">
                  <span className="av">
                    {value.me.avatarUrl ? (
                      <img src={value.me.avatarUrl} alt="" />
                    ) : (
                      initials(value.me.name)
                    )}
                  </span>
                  <span>{value.me.name.split(" ")[0]}</span>
                </Link>
                <button
                  className="btn ghost sm"
                  onClick={() =>
                    void value
                      .signOut()
                      .catch((error) => toast(errorMessage(error), "error"))
                  }
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link className="btn ghost sm" href="/login">
                  Log in
                </Link>
                <Link className="btn sm" href="/register">
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main" className="wrap main-content">
        {children}
      </main>
      <footer className="footer">
        <div className="wrap">
          <p>
            <b>EXPRT — Experts United.</b> Ask. Answer. Connect. Grow.
          </p>
          <p>
            Content is contributed by users and is not a formal certification,
            regulatory approval or guarantee. Verify safety-critical, legal and
            regulatory decisions with competent professionals and authoritative
            sources.
          </p>
          <p>
            Phase 1 prototype. Questions, answers and profiles load from
            Supabase.
          </p>
        </div>
      </footer>
      {notice && (
        <div
          className={`toast toast-${notice.kind}`}
          role={notice.kind === "error" || notice.kind === "warning" ? "alert" : "status"}
          aria-live={notice.kind === "error" || notice.kind === "warning" ? "assertive" : "polite"}
        >
          <span className="toast-icon" aria-hidden="true">
            {notice.kind === "error" ? "!" : notice.kind === "warning" ? "⚠" : notice.kind === "success" ? "✓" : "i"}
          </span>
          <span>{notice.message}</span>
          <button
            className="toast-dismiss"
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice(null)}
          >
            ×
          </button>
        </div>
      )}
      {confirmation && (
        <div className="confirm-backdrop">
          <section
            className={`confirm-dialog confirm-${confirmation.intent ?? "warning"}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
          >
            <span className="confirm-icon" aria-hidden="true">
              {confirmation.intent === "danger" ? "!" : "⚠"}
            </span>
            <h2 id="confirm-title">{confirmation.title}</h2>
            <p id="confirm-message">{confirmation.message}</p>
            <div className="row confirm-actions">
              <button
                className="btn ghost"
                type="button"
                onClick={() => resolveConfirmation(false)}
              >
                Cancel
              </button>
              <button
                className={`btn ${confirmation.intent === "danger" ? "danger" : "warning"}`}
                type="button"
                autoFocus
                onClick={() => resolveConfirmation(true)}
              >
                {confirmation.confirmLabel ?? "Continue"}
              </button>
            </div>
          </section>
        </div>
      )}
    </Context.Provider>
  );
}
