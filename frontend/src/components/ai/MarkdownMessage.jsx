import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function normalizeAiMarkdown(raw = "") {
  return String(raw || "")
    // Fix literal escaped asterisks/underscores often emitted by LLMs (e.g. "\*The pending PO")
    .replace(/\\([*_`])/g, "$1")
    // Convert standalone bold-only lines like "**Live Business Data (StockSense)**" into real ### headings
    .replace(/^\*\*([^*\n]{3,80})\*\*\s*$/gm, "### $1")
    // Ensure blank line before pipe tables so GFM parses them reliably
    .replace(/([^\n])\n(\|[^\n]+\|\n\|[-:| ]+\|)/g, "$1\n\n$2")
    .trim();
}

function renderWithCitations(children) {
  return React.Children.map(children, (child) => {
    if (typeof child !== "string") return child;
    const parts = child.split(/(\[Source\s+\d+(?:,\s*(?:Source\s+)?\d+)*\])/gi);
    if (parts.length === 1) return child;
    return parts.map((part, idx) => {
      if (/^\[Source\s+\d+/i.test(part)) {
        return (
          <span
            key={idx}
            className="mx-0.5 inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700 align-baseline"
          >
            {part.slice(1, -1)}
          </span>
        );
      }
      return part;
    });
  });
}

export default function MarkdownMessage({ content }) {
  const normalized = normalizeAiMarkdown(content);

  return (
    <div className="ai-markdown text-[13.5px] leading-relaxed text-slate-800 space-y-2.5">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-4 mb-2 text-base font-bold tracking-tight text-slate-900 border-b border-slate-200 pb-1">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-4 mb-2 text-[14.5px] font-bold tracking-tight text-slate-900 border-b border-slate-200 pb-1">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-3.5 mb-1.5 flex items-center gap-1.5 text-[13.5px] font-bold text-primary">
              <span className="inline-block h-3.5 w-1 rounded-full bg-primary/80" />
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="mt-2.5 mb-1 text-[13px] font-semibold text-slate-900">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="my-1.5 text-[13.5px] leading-relaxed text-slate-700">
              {renderWithCitations(children)}
            </p>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900">{children}</strong>
          ),
          em: ({ children }) => (
            <em className="italic text-slate-600">{renderWithCitations(children)}</em>
          ),
          ul: ({ children }) => (
            <ul className="my-2 list-disc space-y-1 pl-5 text-slate-700">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="my-2 list-decimal space-y-1 pl-5 text-slate-700">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed pl-0.5">{renderWithCitations(children)}</li>
          ),
          hr: () => <hr className="my-3 border-slate-200" />,
          blockquote: ({ children }) => (
            <blockquote className="my-2 rounded-r-lg border-l-4 border-primary/40 bg-blue-50/50 px-3 py-2 text-xs text-slate-700">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-3 w-full overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600 border-b border-slate-200">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-slate-100">{children}</tbody>
          ),
          tr: ({ children }) => (
            <tr className="transition-colors hover:bg-slate-50/70">{children}</tr>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2.5 font-semibold whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2.5 align-top text-slate-700">
              {renderWithCitations(children)}
            </td>
          ),
          code: ({ inline, children }) =>
            inline ? (
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-slate-800 border border-slate-200/70">
                {children}
              </code>
            ) : (
              <pre className="my-2.5 overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-xs text-slate-100">
                <code>{children}</code>
              </pre>
            ),
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
