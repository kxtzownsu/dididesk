export type UserActor = { kind: "user"; userId: string };
export type ProjectActor = { kind: "project"; projectKey: string; projectUser: string };
export type Actor = UserActor | ProjectActor;
