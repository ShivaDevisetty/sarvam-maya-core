import { prisma } from "@/lib/prisma";
import { DEFAULT_COLLECTIONS, POLICIES, TWOFA_TYPES, TYPES, type Account } from "./model";
import { riskFor } from "./session";

export type Row = Account & {
  risk: { level: string; reasons: string[]; strength: string } | null;
  due: boolean;
};

const DAY = 86_400_000;

export function matches(row: Row, query: string) {
  const hay = [row.name, row.username, row.uri, row.type, row.collection, row.notes].join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => hay.includes(word));
}

export async function versions(itemId: string, currentCreatedAt?: Date) {
  const changes = await prisma.vaultActivity.findMany({
    where: { itemId, action: { in: ["change", "create"] } },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  if (!changes.length) {
    return [{ version: "current", label: "Current", setAt: (currentCreatedAt ?? new Date()).toISOString(), by: null }];
  }
  return changes.map((c, i) => ({
    version: i === 0 ? "current" : String(i),
    label: i === 0 ? "Current" : `Version ${changes.length - i}`,
    setAt: c.createdAt.toISOString(),
    by: c.user.name,
  }));
}

export type AccountInput = {
  collectionId: string;
  type: string;
  name: string;
  uri: string;
  username: string;
  password?: string;
  twofaEnabled: boolean;
  twofaTypes: string[];
  policy: string;
  notes: string;
};

export function readAccount(body: Record<string, unknown>, collections: Set<string>, requirePassword = false): AccountInput | string {
  const str = (k: string, max: number) => (typeof body[k] === "string" ? (body[k] as string).trim().slice(0, max) : "");
  const v: AccountInput = {
    collectionId: str("collectionId", 64),
    type: str("type", 40),
    name: str("name", 120),
    uri: str("uri", 500),
    username: str("username", 200),
    password: typeof body.password === "string" ? body.password : "",
    twofaEnabled: body.twofaEnabled === true || body.twofaEnabled === "true",
    twofaTypes: (Array.isArray(body.twofaTypes) ? body.twofaTypes : String(body.twofaTypes ?? "").split(","))
      .map((t) => String(t).trim())
      .filter(Boolean),
    policy: str("policy", 10) || "180",
    notes: typeof body.notes === "string" ? body.notes.slice(0, 2000) : "",
  };
  if (!collections.has(v.collectionId)) return "Choose a collection";
  if (!(TYPES as readonly string[]).includes(v.type as any)) return "Choose a type";
  if (!v.name) return "Name is required";
  if (!v.username) return "Username is required";
  if (v.uri && !/^(https?:\/\/|[\w.-]+\.\w{2,})/i.test(v.uri)) return "Address must be a web address";
  if (v.uri && !/^[a-z]+:\/\//i.test(v.uri)) v.uri = `https://${v.uri}`;
  if (!(POLICIES as readonly string[]).includes(v.policy as any)) return "Choose how often to change it";
  if (v.twofaEnabled && (v.twofaTypes.length === 0 || !v.twofaTypes.every((t) => (TWOFA_TYPES as readonly string[]).includes(t as any)))) {
    return "Pick at least one 2-step type";
  }
  if (requirePassword && !v.password) {
    return "Password is required";
  }
  return v;
}

export const BACKUP_TYPES = /\.(pdf|png|jpe?g|txt)$/i;
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
