import type { Repeat } from "./tasks";
export type Area = { id: string; name: string; kind: "area" | "resource"; archived: boolean };
export type ProjectStatus = "idea" | "active" | "paused" | "done" | "archived";
export type Project = { id: string; name: string; area_id: string | null; status: ProjectStatus; progress: number; due: string | null; updated_at: string };
export type Task = { id: string; title: string; project_id: string | null; today: boolean; done: boolean; due: string | null; created_at: string; priority: number; repeat: Repeat | null };
export type InboxItem = { id: string; content: string; created_at: string };
export type Note = { id: string; title: string; body: string; source: string | null; level: number; project_id: string | null; area_id: string | null; updated_at: string };
export type EventKind = "meeting" | "reminder" | "birthday";
export type CalEvent = { id: string; title: string; starts_at: string; kind: EventKind; yearly: boolean };
export type Persona = "estudante" | "clt" | "autonomo" | "empresario" | "outro";
export type Profile = { user_id: string; display_name: string | null; brand: string; palette: string; focus_hours: number; persona: Persona | null; welcomed: boolean; tour_done: boolean; city?: string | null };
export type Review = { id: string; week: string; done: number[] };

export type Data = {
  areas: Area[]; projects: Project[]; tasks: Task[]; inbox: InboxItem[];
  notes: Note[]; events: CalEvent[]; profile: Profile | null; review: Review | null;
};
