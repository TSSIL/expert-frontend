"use client";
/* eslint-disable @next/next/no-img-element -- User photos are served directly from the Supabase Storage CDN. */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { initials } from "@/lib/data";
import { errorMessage, photoValidationError } from "@/lib/repository";
import type { Database, Industry, Taxonomy, ToastKind, User } from "@/lib/types";
import { Field, QuestionCard } from "./Shared";
export function ProfileSetup({
  me,
  saveProfile,
  saveAvatar,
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
  saveAvatar: (file: File) => Promise<void>;
  taxonomy: Taxonomy;
  toast: (s: string, kind?: ToastKind) => void;
  router: ReturnType<typeof useRouter>;
}) {
  if (!me)
    return <div className="card">Please log in to set up your profile.</div>;
  return (
    <ProfileEditor
      me={me}
      setup
      saveProfile={saveProfile}
      saveAvatar={saveAvatar}
      taxonomy={taxonomy}
      toast={toast}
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
  saveAvatar,
  taxonomy,
  toast,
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
  saveAvatar: (file: File) => Promise<void>;
  taxonomy: Taxonomy;
  toast: (s: string, kind?: ToastKind) => void;
  done: () => void;
}) {
  const [inds, setInds] = useState<Industry[]>(me.industries),
    [busy, setBusy] = useState(false),
    [photo, setPhoto] = useState<File | null>(null);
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
            toast("Enter your name.", "error");
            return;
          }
          if (setup && !inds.length) {
            toast("Select at least one industry.", "error");
            return;
          }
          setBusy(true);
          try {
            if (photo) {
              await saveAvatar(photo);
              setPhoto(null);
            }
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
            toast(errorMessage(cause), "error");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="profile-photo-control">
          <span className="av lg">
              {me.avatarUrl ? (
              <img src={me.avatarUrl} alt={`${me.name} profile photo`} />
            ) : (
              initials(me.name)
            )}
          </span>
          <Field label="Profile photo">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0] ?? null;
                if (!file) return;
                const message = photoValidationError(file);
                if (message) {
                  toast(message, "error");
                  event.currentTarget.value = "";
                  return;
                }
                setPhoto(file);
              }}
            />
            <small>JPG, PNG, or WebP. Maximum size: 5 MB.</small>
            {photo && <small>Selected: {photo.name}</small>}
          </Field>
        </div>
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
        <fieldset className="field profile-industries">
          <legend className="profile-industries-legend">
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
  saveAvatar,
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
  saveAvatar: (file: File) => Promise<void>;
  taxonomy: Taxonomy;
  toast: (s: string, kind?: ToastKind) => void;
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
            <span className="av lg">
              {u.avatarUrl ? (
                <img src={u.avatarUrl} alt={`${u.name} profile photo`} />
              ) : (
                initials(u.name)
              )}
            </span>
            <div>
              <h1 className="profile-name">{u.name}</h1>
              <p className="muted profile-subtitle">
                {u.designation || "Professional"}
                {u.org ? ` at ${u.org}` : ""}
              </p>
            </div>
          </div>
          {u.bio && <p className="profile-bio">{u.bio}</p>}
          <div className="tags profile-tags">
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
              saveAvatar={saveAvatar}
              taxonomy={taxonomy}
              toast={toast}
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
