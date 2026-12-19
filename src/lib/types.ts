export type Industry = string;
export type ToastKind = "success" | "error" | "warning" | "info";
export type User = {
  id: string;
  name: string;
  email: string;
  designation: string;
  org: string;
  bio: string;
  avatarUrl: string | null;
  industries: Industry[];
  skills: string[];
};
export type Question = {
  id: string;
  uid: string;
  industry: Industry;
  category: string;
  title: string;
  body: string;
  tags: string[];
  urgency: string;
  status: "open" | "closed";
  created: number;
  accepted: string | null;
  events: { aid: string; t: number }[];
  files: string[];
};
export type Answer = {
  id: string;
  qid: string;
  uid: string;
  body: string;
  created: number;
  likes: string[];
  comments: Comment[];
};
export type Comment = {
  id: string;
  parentId: string | null;
  uid: string;
  body: string;
  t: number;
  edited: boolean;
  deleted: boolean;
  imageUrl: string | null;
};
export type Report = {
  id: string;
  by: string;
  kind: string;
  target: string;
  t: number;
};
export type Database = {
  users: User[];
  questions: Question[];
  answers: Answer[];
  reports: Report[];
};
export type Taxonomy = {
  industries: Industry[];
  categories: Record<string, string[]>;
};
export const EMPTY_DATABASE: Database = {
  users: [],
  questions: [],
  answers: [],
  reports: [],
};
export const EMPTY_TAXONOMY: Taxonomy = { industries: [], categories: {} };
