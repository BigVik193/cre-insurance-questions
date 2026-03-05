"use client";

import { useEffect, useState, useCallback } from "react";
import type { PostWithResponse } from "@/lib/types";

type Tab = "pending" | "sent";

interface Data {
  pending: PostWithResponse[];
  sent: PostWithResponse[];
  stats: { pending: number; sent_this_week: number; total: number };
}

function PostCard({
  post,
  onRefresh,
}: {
  post: PostWithResponse;
  onRefresh: () => void;
}) {
  const [draft, setDraft] = useState(post.response?.draft || "");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(action: "save" | "send" | "ignore") {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, draft }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || "Request failed");
      onRefresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const scoreColor =
    post.relevance_score >= 9
      ? "text-green-400 bg-green-950"
      : post.relevance_score >= 7
      ? "text-yellow-400 bg-yellow-950"
      : "text-gray-400 bg-gray-800";

  const sourceBadge =
    post.source === "reddit"
      ? "bg-orange-950 text-orange-400"
      : "bg-blue-950 text-blue-400";

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-5 space-y-4">
      {/* Post header */}
      <div>
        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
          <span className={`text-xs px-2 py-0.5 rounded font-medium ${sourceBadge}`}>
            {post.source === "reddit" ? "Reddit" : "BiggerPockets"}
          </span>
          <span className="text-xs text-gray-500">{post.subreddit_or_forum}</span>
          <span className={`text-xs px-2 py-0.5 rounded font-mono font-semibold ${scoreColor}`}>
            {post.relevance_score}/10
          </span>
        </div>
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-white font-semibold hover:text-blue-400 transition-colors"
        >
          {post.title}
        </a>
        <p className="text-xs text-gray-500 mt-0.5">by u/{post.author}</p>
      </div>

      {/* Post body */}
      <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap border-l-2 border-gray-700 pl-3">
        {post.body.length > 800 ? post.body.slice(0, 800) + "..." : post.body}
      </p>

      {/* Response area */}
      <div className="space-y-2">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type your response here..."
          rows={5}
          className="w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2.5 text-sm text-gray-200 placeholder-gray-600 resize-y focus:outline-none focus:border-gray-500 leading-relaxed"
        />

        {error && <p className="text-xs text-red-400">{error}</p>}

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => submit("save")}
            disabled={loading || !draft.trim()}
            className="text-xs px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-md transition-colors disabled:opacity-40"
          >
            Save draft
          </button>

          {post.source === "reddit" && (
            <button
              onClick={() => submit("send")}
              disabled={loading || !draft.trim()}
              className="text-xs px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-blue-100 rounded-md transition-colors disabled:opacity-40"
            >
              {loading ? "Sending..." : "Send to Reddit"}
            </button>
          )}

          {post.source === "biggerpockets" && (
            <>
              <button
                onClick={copy}
                disabled={!draft.trim()}
                className="text-xs px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-blue-200 rounded-md transition-colors disabled:opacity-40"
              >
                {copied ? "Copied!" : "Copy response"}
              </button>
              <button
                onClick={() => submit("send")}
                disabled={loading || !draft.trim()}
                className="text-xs px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-md transition-colors disabled:opacity-40"
              >
                Mark sent
              </button>
            </>
          )}

          <button
            onClick={() => submit("ignore")}
            disabled={loading}
            className="text-xs px-3 py-1.5 text-gray-600 hover:text-gray-400 transition-colors disabled:opacity-40 ml-auto"
          >
            Ignore
          </button>
        </div>
      </div>
    </div>
  );
}

function SentCard({ post }: { post: PostWithResponse }) {
  const sourceBadge =
    post.source === "reddit"
      ? "bg-orange-950 text-orange-400"
      : "bg-blue-950 text-blue-400";

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span className={`text-xs px-2 py-0.5 rounded font-medium ${sourceBadge}`}>
          {post.source === "reddit" ? "Reddit" : "BiggerPockets"}
        </span>
        <span className="text-xs text-gray-500">{post.subreddit_or_forum}</span>
        <span className="text-xs text-gray-600 ml-auto">
          {post.response?.sent_at
            ? new Date(post.response.sent_at + "Z").toLocaleDateString()
            : ""}
        </span>
      </div>
      <a
        href={post.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-gray-200 text-sm font-medium hover:text-blue-400 transition-colors block"
      >
        {post.title}
      </a>
      {post.response && (
        <p className="text-gray-400 text-xs leading-relaxed border-l-2 border-gray-700 pl-3">
          {post.response.draft}
        </p>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<Tab>("pending");
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const res = await fetch("/api/posts");
    const json = (await res.json()) as Data;
    setData(json);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const stats = data?.stats ?? { pending: 0, sent_this_week: 0, total: 0 };
  const posts = tab === "pending" ? (data?.pending ?? []) : (data?.sent ?? []);

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Top nav */}
      <div className="border-b border-gray-800 px-6 py-3 flex items-center justify-between">
        <div>
          <h1 className="font-semibold text-gray-200">Manual Response Dashboard</h1>
          <p className="text-xs text-gray-600">Read questions, write your own answers</p>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <div>
            <span className="text-gray-500">Pending</span>
            <span className="ml-1.5 font-semibold text-yellow-400">{stats.pending}</span>
          </div>
          <div>
            <span className="text-gray-500">Sent this week</span>
            <span className="ml-1.5 font-semibold text-green-400">{stats.sent_this_week}</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 border-b border-gray-800 flex gap-1">
        {(["pending", "sent"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium capitalize border-b-2 transition-colors -mb-px ${
              tab === t
                ? "border-blue-500 text-white"
                : "border-transparent text-gray-500 hover:text-gray-300"
            }`}
          >
            {t}
            {t === "pending" && data && data.pending.length > 0 && (
              <span className="ml-1.5 text-xs bg-yellow-900 text-yellow-400 px-1.5 py-0.5 rounded-full">
                {data.pending.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="px-6 py-5">
        {loading ? (
          <p className="text-gray-500 text-sm">Loading...</p>
        ) : posts.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-gray-500 text-sm">
              {tab === "pending"
                ? "No pending questions. Run a scan in the bot app to pull new posts."
                : "No responses sent yet."}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 max-w-2xl">
            {tab === "pending"
              ? posts.map((post) => (
                  <PostCard key={post.id} post={post} onRefresh={fetchData} />
                ))
              : posts.map((post) => <SentCard key={post.id} post={post} />)}
          </div>
        )}
      </div>
    </div>
  );
}
