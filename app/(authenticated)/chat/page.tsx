"use client";

import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { useSession } from "next-auth/react";
import { useState, useEffect, useRef, type ChangeEvent, type FormEvent } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function ChatPage() {
  const { data: session } = useSession();
  const { messages, sendMessage, status } = useChat();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const isLoading = status === "streaming" || status === "submitted";

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage({ text: input });
    setInput("");
  };

  return (
    <main className="mx-auto flex h-[calc(100vh-4rem)] max-w-3xl flex-col p-4">
      <div className="mb-4">
        <h1 className="text-3xl font-bold text-gray-900">Platform Assistant</h1>
        <p className="mt-2 text-sm text-gray-600">
          Ask questions about your infrastructure. Acting as {session?.user?.email}
        </p>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto pb-4">
        {messages.length === 0 && (
          <div className="flex h-full items-center justify-center text-gray-400">
            <p>Ask me about your projects, apps, or deployments.</p>
          </div>
        )}
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="rounded-lg bg-gray-100 px-4 py-2">
              <p className="text-sm text-gray-500">Thinking...</p>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 border-t pt-4">
        <input
          value={input}
          onChange={handleInputChange}
          placeholder="What apps are deployed for alpha-lima?"
          className="flex-1 rounded-lg border border-gray-200 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </main>
  );
}

function MessageBubble({ message }: { message: UIMessage }) {
  if (message.role === "user") {
    const text = message.parts
      .filter((p) => p.type === "text")
      .map((p) => (p.type === "text" ? p.text : ""))
      .join("");
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-lg bg-blue-600 px-4 py-2 text-white">
          <p className="text-sm">{text}</p>
        </div>
      </div>
    );
  }

  // Assistant message — render each part separately
  return (
    <div className="flex flex-col gap-2">
      {message.parts.map((part, i) => {
        if (part.type === "text" && part.text.trim()) {
          return (
            <div key={i} className="flex justify-start">
              <div className="prose prose-sm max-w-[80%] rounded-lg bg-gray-100 px-4 py-2 text-gray-900">
                <Markdown remarkPlugins={[remarkGfm]}>{part.text}</Markdown>
              </div>
            </div>
          );
        }
        if (part.type.startsWith("tool-")) {
          const name = "toolName" in part ? String(part.toolName) : part.type;
          const state = "state" in part ? String(part.state) : "pending";
          return (
            <div key={i} className="flex justify-start">
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs text-gray-500">
                {state === "result" ? "✓" : "⟳"} {name}
              </div>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
