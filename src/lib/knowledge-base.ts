"use client";

import { createClient } from "@/lib/supabase/client";

/** In-memory cache to avoid re-fetching on every AI call */
let cachedContent = "";
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch the admin-managed knowledge base content.
 * Cached for 5 minutes to minimize DB calls during rapid session generation.
 * Returns empty string if table doesn't exist or is empty — never throws.
 */
export async function getKnowledgeBase(): Promise<string> {
  if (cachedContent && Date.now() - cacheTimestamp < CACHE_TTL) {
    return cachedContent;
  }

  try {
    const supabase = createClient();
    const { data } = await supabase
      .from("admin_knowledge_base")
      .select("content")
      .limit(1)
      .single();

    cachedContent = data?.content || "";
    cacheTimestamp = Date.now();
    return cachedContent;
  } catch {
    // Table may not exist yet (migration not run) — graceful fallback
    return cachedContent || "";
  }
}
