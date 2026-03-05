import { NextRequest, NextResponse } from "next/server";
import { upsertResponse, markResponseSent, ignorePost } from "@/lib/db";
import { postComment } from "@/lib/reddit";
import { getPendingPosts } from "@/lib/db";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const postId = parseInt(id);
  const body = (await req.json()) as {
    action: "save" | "send" | "ignore";
    draft?: string;
  };

  if (body.action === "ignore") {
    ignorePost(postId);
    return NextResponse.json({ ok: true });
  }

  if (!body.draft?.trim()) {
    return NextResponse.json({ error: "Draft is required" }, { status: 400 });
  }

  const responseId = upsertResponse(postId, body.draft);

  if (body.action === "send") {
    // Find the post to get its external_id and source
    const posts = getPendingPosts();
    const post = posts.find((p) => p.id === postId);

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    if (post.source === "reddit") {
      await postComment(post.external_id, body.draft);
    }

    markResponseSent(responseId, postId);
  }

  return NextResponse.json({ ok: true, response_id: responseId });
}
