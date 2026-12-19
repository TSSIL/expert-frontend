"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { initials } from "@/lib/data";
import { errorMessage } from "@/lib/repository";
import type { Database, Industry, Taxonomy, User } from "@/lib/types";
import { Field, QuestionCard } from "./Shared";
export function ProfileSetup({
  me,
  saveProfile,
  taxonomy,
  toast,
  router,
}: {
  me: User | null;
  saveProfile: (
    p: Pick<
      User,
      "name" | "designation" | "org" | "bio" | "industries" | "skills"
    >,
  ) => Promise<void>;
  taxonomy: Taxonomy;
  toast: (s: string) => void;
  router: ReturnType<typeof useRouter>;
}) {
  if (!me)
    return <div className="card">Please log in to set up your profile.</div>;
  return (
    <ProfileEditor
      me={me}
      setup
      saveProfile={saveProfile}
      taxonomy={taxonomy}
      done={() => {
        toast("Profile saved.");
        router.push("/");
      }}
    />
  );
}
function ProfileEditor({
  me,
  setup,
  saveProfile,
  taxonomy,
  done,
}: {
  me: User;
  setup?: boolean;
  saveProfile: (
    p: Pick<
      User,
      "name" | "designation" | "org" | "bio" | "industries" | "skills"
    >,
  ) => Promise<void>;
  taxonomy: Taxonomy;
  done: () => void;
}) {
  const [inds, setInds] = useState<Industry[]>(me.industries),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const pct = Math.round(
    ([
      me.name,
      me.designation,
      me.org,
      me.industries.length,
      me.skills.length,
    ].filter(Boolean).length /
      5) *
      100,
  );
  return (
    <div className="card">
      <h2>{setup ? "Set up your profile" : "Edit profile"}</h2>
      {setup && (
        <p className="muted">
          Choose your industry and skills so we can show relevant questions.
        </p>
      )}
      <p className="muted">Profile completion: {pct}%</p>
      <div className="progress">
        <i style={{ width: `${pct}%` }} />
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget),
            name = String(fd.get("name")).trim();
          if (!name) {
            setError("Enter your name.");
            return;
          }
          if (setup && !inds.length) {
            setError("Select at least one industry.");
            return;
          }
          setBusy(true);
          try {
            await saveProfile({
              name,
              designation: String(fd.get("designation")),
              org: String(fd.get("org")),
              bio: String(fd.get("bio")),
              industries: inds,
              skills: String(fd.get("skills"))
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean),
            });
            done();
          } catch (cause) {
            setError(errorMessage(cause));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Full name">
          <input name="name" defaultValue={me.name} required />
        </Field>
        <Field label="Designation">
          <input name="designation" defaultValue={me.designation} />
        </Field>
        <Field label="Organisation">
          <input name="org" defaultValue={me.org} />
        </Field>
        <Field label="About">
          <textarea name="bio" maxLength={500} defaultValue={me.bio} />
        </Field>
        <fieldset className="field" style={{ border: 0, padding: 0 }}>
          <legend style={{ fontWeight: 600, marginBottom: 6 }}>
            Industries
          </legend>
          <div className="checks">
            {taxonomy.industries.map((i) => (
              <label key={i}>
                <input
                  type="checkbox"
                  checked={inds.includes(i)}
                  onChange={(e) =>
                    setInds(
                      e.target.checked
                        ? [...inds, i]
                        : inds.filter((x) => x !== i),
                    )
                  }
                />
                {i}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Skills and interests">
          <input name="skills" defaultValue={me.skills.join(", ")} />
          <small>Separate with commas.</small>
        </Field>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>
          {busy ? "Saving…" : setup ? "Save and continue" : "Save profile"}
        </button>
      </form>
    </div>
  );
}
export function ProfilePage({
  uid,
  db,
  me,
  saveProfile,
  taxonomy,
  toast,
}: {
  uid: string;
  db: Database;
  me: User | null;
  saveProfile: (
    p: Pick<
      User,
      "name" | "designation" | "org" | "bio" | "industries" | "skills"
    >,
  ) => Promise<void>;
  taxonomy: Taxonomy;
  toast: (s: string) => void;
}) {
  const u = db.users.find((x) => x.id === uid);
  if (!u)
    return (
      <div className="card">
        <h1>Member not found</h1>
      </div>
    );
  const qs = db.questions.filter((q) => q.uid === uid),
    as = db.answers.filter((a) => a.uid === uid),
    accepted = db.questions.filter((q) =>
      as.some((a) => a.id === q.accepted),
    ).length;
  return (
    <div className="layout">
      <section className="main-col">
        <div className="card">
          <div className="member">
            <span className="av lg">{initials(u.name)}</span>
            <div>
              <h1 style={{ margin: 0 }}>{u.name}</h1>
              <p className="muted" style={{ margin: 0 }}>
                {u.designation || "Professional"}
                {u.org ? ` at ${u.org}` : ""}
              </p>
            </div>
          </div>
          {u.bio && <p style={{ marginTop: 17 }}>{u.bio}</p>}
          <div className="tags" style={{ marginTop: 15 }}>
            {u.industries.map((i) => (
              <span className={`pill ${i}`} key={i}>
                {i}
              </span>
            ))}
            {u.skills.map((s) => (
              <span className="tag" key={s}>
                {s}
              </span>
            ))}
          </div>
        </div>
        {me?.id === uid && (
          <div className="card">
            <ProfileEditor
              me={u}
              saveProfile={saveProfile}
              taxonomy={taxonomy}
              done={() => toast("Profile saved.")}
            />
          </div>
        )}
        <h2>Questions by {u.name.split(" ")[0]}</h2>
        {qs.map((q) => (
          <QuestionCard key={q.id} q={q} db={db} />
        ))}
      </section>
      <aside>
        <div className="card">
          <h3>Contributions</h3>
          <div className="stats">
            <div className="stat">
              <span>Questions</span>
              <b>{qs.length}</b>
            </div>
            <div className="stat">
              <span>Answers</span>
              <b>{as.length}</b>
            </div>
            <div className="stat">
              <span>Accepted answers</span>
              <b>{accepted}</b>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
