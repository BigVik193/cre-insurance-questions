import { NextResponse } from "next/server";
import { getPendingPosts, getSentPosts, getStats } from "@/lib/db";

export async function GET() {
  const pending = getPendingPosts();
  const sent = getSentPosts();
  const stats = getStats();
  return NextResponse.json({ pending, sent, stats });
}
