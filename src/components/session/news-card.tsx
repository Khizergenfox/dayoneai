"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AskMentorButton } from "./ask-mentor-button";
import { Newspaper, ExternalLink, Calendar, CheckCircle, Sparkles } from "lucide-react";
import type { SessionNews } from "@/types/session";

interface NewsCardProps {
  news: SessionNews;
  role: string;
}

export function NewsCard({ news, role }: NewsCardProps) {
  const hasRealSource = !!news.url;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <Badge variant="outline" className="w-fit gap-1 text-xs">
            <Newspaper className="h-3 w-3" />
            AI Update · Relevant to {role}
          </Badge>
          <Badge
            variant="outline"
            className={`gap-1 text-[10px] ${hasRealSource ? "text-green-500 border-green-500/30" : "text-muted-foreground"}`}
          >
            {hasRealSource ? (
              <><CheckCircle className="h-2.5 w-2.5" />Source linked</>
            ) : (
              <><Sparkles className="h-2.5 w-2.5" />AI-generated</>
            )}
          </Badge>
        </div>
        <h3 className="font-semibold">{news.title}</h3>
        {news.publishedDate && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Calendar className="h-3 w-3" />
            {new Date(news.publishedDate).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{news.summary}</p>

        <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
          <p className="mb-1 text-xs font-medium text-primary">
            Why this matters for you
          </p>
          <p className="text-sm">{news.whyItMatters}</p>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Source:{" "}
            {news.url ? (
              <a
                href={news.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
                aria-label={`${news.source} — opens in new tab`}
              >
                {news.source}
              </a>
            ) : (
              news.source
            )}
          </p>
          {news.url && (
            <a
              href={news.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted transition-colors"
            >
              Read Full Article
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <AskMentorButton
          context={`Tell me more about this AI news: "${news.title}". Summary: ${news.summary}. Why it matters: ${news.whyItMatters}. How does this impact my role specifically?`}
          label="Ask about this news"
        />
      </CardContent>
    </Card>
  );
}
