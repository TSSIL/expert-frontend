"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "./AppShell";
import { QuestionCard } from "./Shared";
import { AuthPage } from "./AuthPage";
import { AskPage, QuestionDetail } from "./QuestionViews";
import { ProfilePage, ProfileSetup } from "./ProfileViews";

export function Forum() {
  const {
      db,
      me,
      ready,
      toast,
      addQuestion,
      addAnswer,
      saveProfile,
      taxonomy,
    } = useApp(),
    pathname = usePathname(),
    router = useRouter();
  const [filter, setFilter] = useState("All"),
    [sort, setSort] = useState("latest"),
    [query, setQuery] = useState(""),
    [showMore, setShowMore] = useState(false);
  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get("q") || "");
  }, [pathname]);
  const searched = query.trim().toLowerCase();
  const questions = useMemo(() => {
    let list = db.questions.filter(
      (q) =>
        (filter === "All" || q.industry === filter) &&
        (!searched ||
          [q.title, q.body, q.category, ...q.tags]
            .join(" ")
            .toLowerCase()
            .includes(searched)),
    );
    if (sort === "unanswered")
      list = list.filter((q) => !db.answers.some((a) => a.qid === q.id));
    if (sort === "answers")
      list.sort(
        (a, b) =>
          db.answers.filter((x) => x.qid === b.id).length -
          db.answers.filter((x) => x.qid === a.id).length,
      );
    else list.sort((a, b) => b.created - a.created);
    return list;
  }, [db, filter, sort, searched]);
  if (!ready) return <div className="card">Loading EXPRT…</div>;
  const segments = pathname.split("/").filter(Boolean),
    page = segments[0] || "home";
  const goLogin = () => {
    router.push(`/login?next=${encodeURIComponent(pathname)}`);
  };
  if (page === "questions" && segments[1])
    return (
      <QuestionDetail
        qid={segments[1]}
        db={db}
        me={me}
        toast={toast}
        addAnswer={addAnswer}
        goLogin={goLogin}
      />
    );
  if (page === "ask")
    return (
      <AskPage
        me={me}
        db={db}
        addQuestion={addQuestion}
        taxonomy={taxonomy}
        toast={toast}
        goLogin={goLogin}
      />
    );
  if (page === "login" || page === "register")
    return <AuthPage page={page} router={router} />;
  if (page === "profile" && segments[1] === "setup")
    return (
      <ProfileSetup
        me={me}
        saveProfile={saveProfile}
        taxonomy={taxonomy}
        toast={toast}
        router={router}
      />
    );
  if (page === "profile" && segments[1])
    return (
      <ProfilePage
        uid={segments[1]}
        db={db}
        me={me}
        saveProfile={saveProfile}
        taxonomy={taxonomy}
        toast={toast}
      />
    );
  return (
    <div className="layout">
      <section className="main-col">
        <div className="hero">
          <p className="eyebrow">EXPRT · Experts United</p>
          <div className="row between">
            <div>
              <h1>Open forum</h1>
              <p>
                Practical questions from Textile, Leather and Automotive
                professionals.
              </p>
            </div>
            <Link className="btn" href={me ? "/ask" : "/login?next=/ask"}>
              ＋ Ask a question
            </Link>
          </div>
        </div>
        <div className="chips" role="group" aria-label="Filter by industry">
          {["All", ...taxonomy.industries].map((i) => (
            <button
              key={i}
              className="chip"
              aria-pressed={filter === i}
              onClick={() => {
                setFilter(i);
                setShowMore(false);
              }}
            >
              {i}
            </button>
          ))}
        </div>
        <div className="filter-row">
          <label htmlFor="sort">Sort by</label>
          <select
            id="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="latest">Latest questions</option>
            <option value="unanswered">Unanswered</option>
            <option value="answers">Most answers</option>
          </select>
          {searched && (
            <span className="muted">
              Results for “{query}”{" "}
              <button
                className="btn ghost sm"
                onClick={() => {
                  setQuery("");
                  router.replace("/");
                }}
              >
                Clear
              </button>
            </span>
          )}
        </div>
        {questions.slice(0, showMore ? questions.length : 8).map((q) => (
          <QuestionCard key={q.id} q={q} db={db} />
        ))}
        {questions.length === 0 && (
          <div className="card empty">
            <h3>No questions found</h3>
            <p className="muted">
              Try another industry or search term, or be the first to ask.
            </p>
            <Link className="btn" href={me ? "/ask" : "/login?next=/ask"}>
              Ask a question
            </Link>
          </div>
        )}
        {questions.length > 8 && !showMore && (
          <button className="btn ghost" onClick={() => setShowMore(true)}>
            Show more questions
          </button>
        )}
      </section>
      <aside>
        <div className="card">
          <h3 className="side-title">Community</h3>
          <div className="stats">
            <div className="stat">
              <span>Questions</span>
              <b>{db.questions.length}</b>
            </div>
            <div className="stat">
              <span>Answers</span>
              <b>{db.answers.length}</b>
            </div>
            <div className="stat">
              <span>Resolved (accepted answer)</span>
              <b>{db.questions.filter((q) => q.accepted).length}</b>
            </div>
            <div className="stat">
              <span>Members</span>
              <b>{db.users.length}</b>
            </div>
          </div>
        </div>
        <div className="card">
          <h3>How it works</h3>
          <p className="muted">
            Ask a practical question, get answers from the community, and accept
            the one that helped. Resolved questions stay searchable for
            everyone.
          </p>
          {!me && (
            <Link className="btn ghost sm" href="/register">
              Join EXPRT
            </Link>
          )}
        </div>
        <div className="callout">
          ⚠ Community answers are peer contributions. Verify safety-critical,
          legal and regulatory decisions with qualified professionals.
        </div>
      </aside>
    </div>
  );
}
