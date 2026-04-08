"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";
import { Lightbulb, AlertTriangle, Info, Zap } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
}

// Mermaid diagram component with dynamic import
function MermaidDiagram({ chart }: { chart: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function render() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "neutral",
          securityLevel: "strict",
          fontFamily: "inherit",
        });
        const id = `mermaid-${Math.random().toString(36).slice(2, 9)}`;
        const { svg: rendered } = await mermaid.render(id, chart.trim());
        if (!cancelled) setSvg(rendered);
      } catch {
        if (!cancelled) setError(true);
      }
    }

    render();
    return () => { cancelled = true; };
  }, [chart]);

  if (error) {
    return (
      <pre className="my-3 rounded-lg bg-muted p-3 text-xs font-mono overflow-x-auto">
        {chart}
      </pre>
    );
  }

  if (!svg) {
    return (
      <div className="my-3 flex h-24 items-center justify-center rounded-lg border border-border bg-muted/30">
        <span className="text-xs text-muted-foreground">Loading diagram...</span>
      </div>
    );
  }

  return (
    // Mobile gets a right-edge fade indicator to hint at horizontal scroll for wide diagrams.
    // `md:hidden` on the fade means desktop renders byte-identical to the original.
    <div className="relative my-3">
      <div
        ref={containerRef}
        className="overflow-x-auto rounded-lg border border-border bg-white p-3 dark:bg-muted/30 [&_svg]:mx-auto [&_svg]:max-w-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-6 rounded-r-lg bg-gradient-to-l from-background to-transparent md:hidden"
        aria-hidden="true"
      />
    </div>
  );
}

const components: Components = {
  blockquote: ({ children }) => {
    const text = extractText(children);
    const callout = detectCallout(text);

    if (callout) {
      return (
        <div className={`my-5 flex gap-3 rounded-lg border-l-4 px-4 py-3.5 ${callout.style}`}>
          <callout.icon className={`mt-0.5 h-5 w-5 shrink-0 ${callout.iconColor}`} />
          <div className="text-sm leading-relaxed [&>div]:m-0">{children}</div>
        </div>
      );
    }

    return (
      <blockquote className="my-3 border-l-2 border-muted-foreground/30 pl-3 text-sm text-muted-foreground italic">
        {children}
      </blockquote>
    );
  },
  h2: ({ children }) => (
    <h2 className="mt-8 mb-3 text-lg font-bold tracking-tight first:mt-2">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-7 pt-5 border-t border-border/30 mb-3 text-base font-bold tracking-tight text-foreground first:mt-3 first:pt-0 first:border-t-0">
      {children}
    </h3>
  ),
  ul: ({ children }) => (
    <ul className="my-2 space-y-1.5 pl-0 list-none">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 space-y-1.5 pl-0 list-none counter-reset-item">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="flex gap-2 text-sm leading-relaxed">
      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
      <span>{children}</span>
    </li>
  ),
  code: ({ children, className }) => {
    // Mermaid diagram detection
    const language = className?.replace("language-", "");
    if (language === "mermaid") {
      const chart = extractText(children);
      return <MermaidDiagram chart={chart} />;
    }

    // Inline code (no language class)
    if (!className) {
      return (
        <code className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-mono text-primary">
          {children}
        </code>
      );
    }
    // Code block
    return (
      <code className={`block rounded-lg bg-muted p-3 text-xs font-mono overflow-x-auto ${className}`}>
        {children}
      </code>
    );
  },
  p: ({ children }) => (
    <div className="text-sm leading-[1.65] text-foreground/90 my-3">{children}</div>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  // Table support — mobile gets a right-edge fade indicator to hint at horizontal scroll.
  // `md:hidden` on the fade means desktop renders byte-identical to the original (no fade).
  table: ({ children }) => (
    <div className="relative my-3">
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm border-collapse">
          {children}
        </table>
      </div>
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-6 rounded-r-lg bg-gradient-to-l from-background to-transparent md:hidden"
        aria-hidden="true"
      />
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-muted/50 border-b border-border">{children}</thead>
  ),
  tbody: ({ children }) => (
    <tbody>{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="border-b border-border/50 last:border-0 even:bg-muted/20">{children}</tr>
  ),
  th: ({ children }) => (
    <th className="px-3 py-2 text-left text-xs font-semibold text-foreground">{children}</th>
  ),
  td: ({ children }) => (
    <td className="px-3 py-2 text-xs text-foreground/80">{children}</td>
  ),
  // External links — render as plain links (no YouTube embeds, AI-generated URLs are unreliable)
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
      {children}
    </a>
  ),
};

function extractText(node: React.ReactNode): string {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (node && typeof node === "object" && "props" in (node as object)) {
    const el = node as { props?: { children?: React.ReactNode } };
    return extractText(el.props?.children);
  }
  return "";
}

type CalloutType = {
  style: string;
  icon: typeof Lightbulb;
  iconColor: string;
};

function detectCallout(text: string): CalloutType | null {
  const lower = text.toLowerCase();
  if (lower.includes("**key point:**") || lower.includes("**key:**")) {
    return {
      style: "border-l-blue-500 bg-blue-500/5",
      icon: Lightbulb,
      iconColor: "text-blue-500",
    };
  }
  if (lower.includes("**tip:**") || lower.includes("**pro tip:**")) {
    return {
      style: "border-l-green-500 bg-green-500/5",
      icon: Zap,
      iconColor: "text-green-500",
    };
  }
  if (lower.includes("**warning:**") || lower.includes("**caution:**")) {
    return {
      style: "border-l-amber-500 bg-amber-500/5",
      icon: AlertTriangle,
      iconColor: "text-amber-500",
    };
  }
  if (lower.includes("**example:**") || lower.includes("**note:**")) {
    return {
      style: "border-l-purple-500 bg-purple-500/5",
      icon: Info,
      iconColor: "text-purple-500",
    };
  }
  return null;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  return (
    <article className="max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{content}</ReactMarkdown>
    </article>
  );
}
