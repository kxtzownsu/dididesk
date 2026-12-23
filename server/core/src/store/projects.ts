import type { Project } from "@opendesk/protocol";
import { and, asc, eq } from "drizzle-orm";
import type { Database } from "../database/database.ts";
import { projects } from "../database/schema.ts";

const project = { key: projects.key, name: projects.name, createdAt: projects.createdAt };

export function listProjects(database: Database, userId: string): Promise<Project[]> {
  return Promise.resolve(
    database
      .select(project)
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(asc(projects.createdAt)),
  );
}

export async function isProject(database: Database, key: string): Promise<boolean> {
  const found = await database
    .select({ key: projects.key })
    .from(projects)
    .where(eq(projects.key, key));
  return found.length > 0;
}

export async function isProjectOf(
  database: Database,
  userId: string,
  key: string,
): Promise<boolean> {
  const found = await database
    .select({ key: projects.key })
    .from(projects)
    .where(and(eq(projects.key, key), eq(projects.userId, userId)));
  return found.length > 0;
}

export async function saveProject(
  database: Database,
  entry: Project & { userId: string },
): Promise<Project | null> {
  const [saved] = await database
    .insert(projects)
    .values(entry)
    .onConflictDoUpdate({
      target: projects.key,
      set: { name: entry.name },
      setWhere: eq(projects.userId, entry.userId),
    })
    .returning(project);
  return saved ?? null;
}

export async function deleteProject(
  database: Database,
  userId: string,
  key: string,
): Promise<void> {
  await database.delete(projects).where(and(eq(projects.key, key), eq(projects.userId, userId)));
}
