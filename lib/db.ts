import Database from "better-sqlite3";
import path from "path";
import type { Post, Response, PostWithResponse } from "./types";

// Reads from the bot app's shared database by default.
// Override with DATABASE_PATH env var if needed.
const DB_PATH =
  process.env.DATABASE_PATH ||
  path.resolve(process.cwd(), "../cre-response-bot/data.sqlite");

let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH, { readonly: false });
    db.pragma("journal_mode = WAL");
  }
  return db;
}

export function getPendingPosts(): PostWithResponse[] {
  const database = getDb();

  const rows = database
    .prepare(
      `SELECT p.*, r.id as r_id, r.post_id as r_post_id, r.draft, r.status as r_status, r.edited_at, r.sent_at
       FROM posts p
       LEFT JOIN responses r ON r.post_id = p.id
       WHERE p.status != 'responded'
         AND (r.status IS NULL OR r.status NOT IN ('sent'))
       ORDER BY p.relevance_score DESC, p.created_at DESC`
    )
    .all() as (Post & {
    r_id: number | null;
    r_post_id: number | null;
    draft: string | null;
    r_status: string | null;
    edited_at: string | null;
    sent_at: string | null;
  })[];

  return rows.map((row) => ({
    id: row.id,
    source: row.source,
    external_id: row.external_id,
    title: row.title,
    body: row.body,
    url: row.url,
    author: row.author,
    subreddit_or_forum: row.subreddit_or_forum,
    created_at: row.created_at,
    relevance_score: row.relevance_score,
    status: row.status,
    response: row.r_id
      ? {
          id: row.r_id,
          post_id: row.id,
          draft: row.draft || "",
          status: row.r_status as Response["status"],
          edited_at: row.edited_at,
          sent_at: row.sent_at,
        }
      : null,
  }));
}

export function getSentPosts(): PostWithResponse[] {
  const database = getDb();

  const rows = database
    .prepare(
      `SELECT p.*, r.id as r_id, r.post_id as r_post_id, r.draft, r.status as r_status, r.edited_at, r.sent_at
       FROM posts p
       JOIN responses r ON r.post_id = p.id
       WHERE r.status = 'sent'
       ORDER BY r.sent_at DESC
       LIMIT 50`
    )
    .all() as (Post & {
    r_id: number;
    r_post_id: number;
    draft: string;
    r_status: string;
    edited_at: string | null;
    sent_at: string | null;
  })[];

  return rows.map((row) => ({
    id: row.id,
    source: row.source,
    external_id: row.external_id,
    title: row.title,
    body: row.body,
    url: row.url,
    author: row.author,
    subreddit_or_forum: row.subreddit_or_forum,
    created_at: row.created_at,
    relevance_score: row.relevance_score,
    status: row.status,
    response: {
      id: row.r_id,
      post_id: row.id,
      draft: row.draft,
      status: row.r_status as Response["status"],
      edited_at: row.edited_at,
      sent_at: row.sent_at,
    },
  }));
}

export function upsertResponse(postId: number, draft: string): number {
  const database = getDb();
  const existing = database
    .prepare("SELECT id FROM responses WHERE post_id = ?")
    .get(postId) as { id: number } | undefined;

  if (existing) {
    database
      .prepare(
        "UPDATE responses SET draft = ?, status = 'pending', edited_at = datetime('now') WHERE id = ?"
      )
      .run(draft, existing.id);
    return existing.id;
  } else {
    const result = database
      .prepare(
        "INSERT INTO responses (post_id, draft, status) VALUES (?, ?, 'pending')"
      )
      .run(postId, draft);
    return result.lastInsertRowid as number;
  }
}

export function markResponseSent(responseId: number, postId: number) {
  const database = getDb();
  database
    .prepare(
      "UPDATE responses SET status = 'sent', sent_at = datetime('now') WHERE id = ?"
    )
    .run(responseId);
  database
    .prepare("UPDATE posts SET status = 'responded' WHERE id = ?")
    .run(postId);
}

export function ignorePost(postId: number) {
  getDb()
    .prepare("UPDATE posts SET status = 'ignored' WHERE id = ?")
    .run(postId);
}

export function getStats() {
  const database = getDb();
  const pending = database
    .prepare(
      "SELECT COUNT(*) as c FROM posts WHERE status != 'responded' AND status != 'ignored'"
    )
    .get() as { c: number };
  const sent = database
    .prepare(
      "SELECT COUNT(*) as c FROM responses WHERE status = 'sent' AND sent_at >= datetime('now', '-7 days')"
    )
    .get() as { c: number };
  const total = database
    .prepare("SELECT COUNT(*) as c FROM posts")
    .get() as { c: number };

  return { pending: pending.c, sent_this_week: sent.c, total: total.c };
}
