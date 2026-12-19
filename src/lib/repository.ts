import type { SupabaseClient, User as AuthUser } from "@supabase/supabase-js";
import type { Answer, Database, Question, Taxonomy, User } from "./types";

const millis = (value: string | null) =>
  value ? new Date(value).getTime() : Date.now();
const fail = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

export async function loadCommunity(
  client: SupabaseClient,
  authUser: AuthUser | null,
): Promise<{ db: Database; taxonomy: Taxonomy }> {
  const [
    industryResult,
    categoryResult,
    profileResult,
    profileIndustryResult,
    skillResult,
    questionResult,
    answerResult,
    commentResult,
    reactionResult,
    eventResult,
  ] = await Promise.all([
    client.from("industries").select("id,name,sort_order").order("sort_order"),
    client
      .from("categories")
      .select("id,industry_id,name,sort_order")
      .order("sort_order"),
    client.from("profiles").select("id,full_name,designation,organisation,bio"),
    client.from("profile_industries").select("profile_id,industry_id"),
    client.from("profile_skills").select("profile_id,skill"),
    client
      .from("questions")
      .select(
        "id,author_id,industry_id,category_id,title,body,tags,urgency,status,accepted_answer_id,created_at",
      )
      .order("created_at", { ascending: false }),
    client
      .from("answers")
      .select("id,question_id,author_id,body,created_at")
      .order("created_at"),
    client
      .from("comments")
      .select("id,answer_id,parent_comment_id,author_id,body,created_at")
      .order("created_at"),
    client.from("answer_reactions").select("answer_id,user_id,reaction"),
    client
      .from("accepted_answer_events")
      .select("question_id,answer_id,created_at")
      .order("created_at"),
  ]);
  [
    industryResult,
    categoryResult,
    profileResult,
    profileIndustryResult,
    skillResult,
    questionResult,
    answerResult,
    commentResult,
    reactionResult,
    eventResult,
  ].forEach((result) => fail(result.error));

  const industryNames = new Map(
    (industryResult.data ?? []).map((row) => [
      row.id as string,
      row.name as string,
    ]),
  );
  const categoryNames = new Map(
    (categoryResult.data ?? []).map((row) => [
      row.id as string,
      row.name as string,
    ]),
  );
  const profileIndustries = new Map<string, string[]>();
  for (const row of profileIndustryResult.data ?? [])
    profileIndustries.set(row.profile_id, [
      ...(profileIndustries.get(row.profile_id) ?? []),
      industryNames.get(row.industry_id) ?? row.industry_id,
    ]);
  const profileSkills = new Map<string, string[]>();
  for (const row of skillResult.data ?? [])
    profileSkills.set(row.profile_id, [
      ...(profileSkills.get(row.profile_id) ?? []),
      row.skill,
    ]);
  const users: User[] = (profileResult.data ?? []).map((row) => ({
    id: row.id,
    name: row.full_name,
    email: row.id === authUser?.id ? (authUser.email ?? "") : "",
    designation: row.designation ?? "",
    org: row.organisation ?? "",
    bio: row.bio ?? "",
    industries: profileIndustries.get(row.id) ?? [],
    skills: profileSkills.get(row.id) ?? [],
  }));
  const questionRows = questionResult.data ?? [];
  const answerRows = answerResult.data ?? [];
  const comments = commentResult.data ?? [];
  const reactions = reactionResult.data ?? [];
  const answers: Answer[] = answerRows.map((row) => ({
    id: row.id,
    qid: row.question_id,
    uid: row.author_id,
    body: row.body,
    created: millis(row.created_at),
    likes: reactions
      .filter(
        (reaction) =>
          reaction.answer_id === row.id && reaction.reaction === "helpful",
      )
      .map((reaction) => reaction.user_id),
    comments: comments
      .filter((comment) => comment.answer_id === row.id)
      .map((comment) => ({
        id: comment.id,
        parentId: comment.parent_comment_id,
        uid: comment.author_id,
        body: comment.body,
        t: millis(comment.created_at),
      })),
  }));
  const questions: Question[] = questionRows.map((row) => ({
    id: row.id,
    uid: row.author_id,
    industry: industryNames.get(row.industry_id) ?? row.industry_id,
    category: categoryNames.get(row.category_id) ?? row.category_id,
    title: row.title,
    body: row.body,
    tags: row.tags ?? [],
    urgency:
      row.urgency === "normal"
        ? "Normal"
        : row.urgency[0].toUpperCase() + row.urgency.slice(1),
    status: row.status,
    created: millis(row.created_at),
    accepted: row.accepted_answer_id,
    events: (eventResult.data ?? [])
      .filter((event) => event.question_id === row.id)
      .map((event) => ({ aid: event.answer_id, t: millis(event.created_at) })),
    files: [],
  }));
  const categories: Record<string, string[]> = {};
  for (const row of categoryResult.data ?? []) {
    const name = industryNames.get(row.industry_id) ?? row.industry_id;
    categories[name] = [...(categories[name] ?? []), row.name];
  }
  return {
    db: { users, questions, answers, reports: [] },
    taxonomy: { industries: [...industryNames.values()], categories },
  };
}

export async function createQuestion(
  client: SupabaseClient,
  userId: string,
  question: Pick<
    Question,
    "industry" | "category" | "title" | "body" | "tags" | "urgency"
  >,
) {
  const { data: industry, error: industryError } = await client
    .from("industries")
    .select("id")
    .eq("name", question.industry)
    .single();
  fail(industryError);
  const { data: category, error: categoryError } = await client
    .from("categories")
    .select("id,industry_id")
    .eq("industry_id", industry.id)
    .eq("name", question.category)
    .single();
  fail(categoryError);
  if (category.industry_id !== industry.id)
    throw new Error("Choose a category from the selected industry.");
  const { data, error } = await client
    .from("questions")
    .insert({
      author_id: userId,
      industry_id: industry.id,
      category_id: category.id,
      title: question.title,
      body: question.body,
      tags: question.tags,
      urgency: question.urgency.toLowerCase(),
    })
    .select("id")
    .single();
  fail(error);
  return data.id as string;
}

export async function saveProfile(
  client: SupabaseClient,
  userId: string,
  profile: Pick<
    User,
    "name" | "designation" | "org" | "bio" | "industries" | "skills"
  >,
) {
  const { error } = await client
    .from("profiles")
    .update({
      full_name: profile.name,
      designation: profile.designation || null,
      organisation: profile.org || null,
      bio: profile.bio || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
  fail(error);
  const { data: industryRows, error: industryError } = await client
    .from("industries")
    .select("id,name");
  fail(industryError);
  const selectedIndustries = (industryRows ?? [])
    .filter((row) => profile.industries.includes(row.name))
    .map((row) => ({ profile_id: userId, industry_id: row.id }));
  const { error: removeIndustriesError } = await client
    .from("profile_industries")
    .delete()
    .eq("profile_id", userId);
  fail(removeIndustriesError);
  if (selectedIndustries.length) {
    const result = await client
      .from("profile_industries")
      .insert(selectedIndustries);
    fail(result.error);
  }
  const skills = [
    ...new Set(profile.skills.map((skill) => skill.trim()).filter(Boolean)),
  ];
  const { error: removeSkillsError } = await client
    .from("profile_skills")
    .delete()
    .eq("profile_id", userId);
  fail(removeSkillsError);
  if (skills.length) {
    const result = await client
      .from("profile_skills")
      .insert(skills.map((skill) => ({ profile_id: userId, skill })));
    fail(result.error);
  }
}

export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "The request failed. Please try again.";
}
