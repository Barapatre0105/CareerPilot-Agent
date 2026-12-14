import { ExternalLink } from "lucide-react";
import ToolActivity from "./ToolActivity.jsx";

const TOKEN_REGEX =
  /(\[[^\]]+\]\s*\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>()]+|\*\*[^*]+\*\*|`[^`]+`)/g;

const SAFE_HTTP_URL_RE = /^https?:\/\//i;

function splitTrailingPunctuation(url) {
  let clean = url;
  let trailing = "";
  while (/[.,;:!?)]$/.test(clean)) {
    const last = clean[clean.length - 1];
    if (last === ")") {
      const openCount = (clean.match(/\(/g) || []).length;
      const closeCount = (clean.match(/\)/g) || []).length;
      if (closeCount <= openCount) break;
    }
    trailing = last + trailing;
    clean = clean.slice(0, -1);
  }
  return { clean, trailing };
}

function renderLink(href, label, key, isUser) {
  if (!SAFE_HTTP_URL_RE.test(href)) {
    return label;
  }
  const cleanLabel = label.replace(/^\*\*|\*\*$/g, "");
  return (
    <a
      key={key}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={
        isUser
          ? "inline-flex items-center gap-1 underline underline-offset-2 font-semibold text-white hover:text-rose-100 break-all"
          : "inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 underline underline-offset-2 break-all"
      }
    >
      <span>{cleanLabel}</span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0 inline" />
    </a>
  );
}

function renderFormattedContent(text, isUser) {
  if (!text) return null;

  const parts = [];
  let lastIndex = 0;
  let match;
  TOKEN_REGEX.lastIndex = 0;

  while ((match = TOKEN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `tok-${match.index}`;

    if (token.startsWith("[")) {
      const mdMatch = token.match(/^\[([^\]]+)\]\s*\((https?:\/\/[^\s)]+)\)$/);
      if (mdMatch) {
        parts.push(renderLink(mdMatch[2], mdMatch[1].trim(), key, isUser));
      } else {
        parts.push(token);
      }
    } else if (/^https?:\/\//i.test(token)) {
      const { clean, trailing } = splitTrailingPunctuation(token);
      parts.push(renderLink(clean, clean, key, isUser));
      if (trailing) parts.push(trailing);
    } else if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong
          key={key}
          className={isUser ? "font-bold text-white" : "font-semibold text-gray-900"}
        >
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={key}
          className={
            isUser
              ? "px-1 py-0.5 rounded bg-rose-700/60 text-xs font-mono"
              : "px-1 py-0.5 rounded bg-gray-100 text-gray-800 text-xs font-mono"
          }
        >
          {token.slice(1, -1)}
        </code>
      );
    } else {
      parts.push(token);
    }

    lastIndex = TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export default function MessageBubble({ role, content, toolsUsed = [] }) {
  const isUser = role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
          isUser
            ? "bg-rose-600 text-white rounded-br-sm"
            : "bg-white text-gray-800 border border-gray-200 rounded-bl-sm"
        }`}
      >
        <div className="whitespace-pre-wrap break-words">
          {renderFormattedContent(content, isUser)}
        </div>
        {!isUser && <ToolActivity toolsUsed={toolsUsed} />}
      </div>
    </div>
  );
}
