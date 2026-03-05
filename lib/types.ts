export type PostSource = "reddit" | "biggerpockets";
export type PostStatus = "new" | "ignored" | "responded";
export type ResponseStatus = "pending" | "approved" | "rejected" | "sent";

export interface Post {
  id: number;
  source: PostSource;
  external_id: string;
  title: string;
  body: string;
  url: string;
  author: string;
  subreddit_or_forum: string;
  created_at: string;
  relevance_score: number;
  status: PostStatus;
}

export interface Response {
  id: number;
  post_id: number;
  draft: string;
  status: ResponseStatus;
  edited_at: string | null;
  sent_at: string | null;
}

export interface PostWithResponse extends Post {
  response: Response | null;
}
