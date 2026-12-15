"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Bot,
  FileAudio,
  FileImage,
  FileText,
  FolderOpen,
  LayoutDashboard,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
  Trash2,
} from "lucide-react";

const API_URL = "http://127.0.0.1:8000";

type Source = {
  filename: string;
  score?: number;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
};

export default function Home() {
  
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Welcome to Cognivault. Upload your documents and ask questions about their contents. Your answers are generated using your local AI service.",
    },
  ]);
  
  const [activeView, setActiveView] = useState<"workspace" | "documents" | "chat">("workspace");
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [documents, setDocuments] = useState<string[]>([]);
  const [error, setError] = useState("");

  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return;

    setUploading(true);
    setError("");

    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append("file", file);

      try {
        const response = await fetch(`${API_URL}/documents/upload`, {
          method: "POST",
          body: formData,
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || `Could not upload ${file.name}`);
        }

        const libraryResponse = await fetch(`${API_URL}/documents`);

if (libraryResponse.ok) {
  const libraryData = await libraryResponse.json();

  setDocuments(
    Array.isArray(libraryData.documents)
      ? libraryData.documents.map(
          (document: { filename: string }) => document.filename
        )
      : []
  );
}
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Upload failed. Check that the AI service is running."
        );
      }
    }

    setUploading(false);
  }
useEffect(() => {
  async function loadDocuments() {
    try {
      const response = await fetch(`${API_URL}/documents`);
      if (!response.ok) {
        throw new Error("Could not load indexed documents.");
      }

      const data = await response.json();
      setDocuments(
        Array.isArray(data.documents)
          ? data.documents.map(
              (document: { filename: string }) => document.filename
            )
          : []
      );
    } catch (err) {
      console.error("Document library:", err);
    }
  }

  void loadDocuments();
}, []);
  async function askQuestion() {
    const prompt = question.trim();
    if (!prompt || loading) return;

    setMessages((previous) => [
      ...previous,
      { role: "user", content: prompt },
    ]);
    setQuestion("");
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: prompt, top_k: 3 }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not generate an answer.");
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: data.answer,
          sources: data.sources || [],
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not connect to the AI service."
      );
    } finally {
      setLoading(false);
    }
  }
    async function deleteDocument(filename: string) {
    const confirmed = window.confirm(
      `Delete "${filename}" and remove its indexed content?`
    );

    if (!confirmed) return;

    setError("");

    try {
      const response = await fetch(
        `${API_URL}/documents/${encodeURIComponent(filename)}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not delete document.");
      }

      setDocuments((previous) =>
        previous.filter((document) => document !== filename)
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not delete the document."
      );
    }
  }

  return (
    <main className="flex h-screen overflow-hidden bg-[#f4f6fa] text-slate-900">
      <aside className="flex w-full flex-col border-b border-slate-200 bg-white shadow-sm md:sticky md:top-0 md:h-screen md:min-h-screen md:w-[250px] md:shrink-0 md:border-r md:border-b-0">
        <div className="flex items-center gap-3 px-6 py-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/15 text-indigo-700 ring-1 ring-violet-400/20">
            <Bot size={23} />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Cognivault</h1>
            <p className="text-[11px] tracking-wide text-slate-500">
              PRIVATE AI WORKSPACE
            </p>
          </div>
        </div>

        <nav className="flex gap-2 px-4 md:flex-col">
          <button
  type="button"
  onClick={() => setActiveView("workspace")}
  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
    activeView === "workspace"
      ? "bg-indigo-50 text-indigo-700"
      : "text-slate-600 hover:bg-slate-50"
  }`}
>
  <LayoutDashboard size={17} />
  Workspace
</button>

<button
  type="button"
  onClick={() => setActiveView("documents")}
  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
    activeView === "documents"
      ? "bg-indigo-50 text-indigo-700"
      : "text-slate-600 hover:bg-slate-50"
  }`}
>
  <FolderOpen size={17} />
  Documents
</button>

<button
  type="button"
  onClick={() => setActiveView("chat")}
  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
    activeView === "chat"
      ? "bg-indigo-50 text-indigo-700"
      : "text-slate-600 hover:bg-slate-50"
  }`}
>
  <MessageSquare size={17} />
  AI Chat
</button>
        </nav>

        <div className="mt-8 hidden px-5 md:block">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            System
          </p>
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <ShieldCheck size={18} className="text-emerald-700" />
            <div>
              <p className="text-xs font-medium">Local-first AI</p>
              <p className="mt-1 text-[10px] text-slate-500">
                Designed for privacy
              </p>
            </div>
          </div>
        </div>

        <div className="mt-auto hidden border-t border-slate-200 p-5 md:block">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Activity size={14} />
            Cognivault AI Service
          </div>
          <p className="mt-2 text-[10px] text-slate-500">
            Offline document intelligence
          </p>
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Bot size={17} className="text-indigo-600" />
            Cognivault <span className="font-normal text-slate-400">/ Workspace</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Running locally
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 sm:p-5 lg:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Workspace</h2>
              <p className="mt-1 text-xs text-slate-500">Your local documents and AI assistant</p>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              LOCAL MODE
            </div>
          </div>
          <div className={`grid min-h-0 flex-1 items-stretch gap-4 ${
  activeView === "workspace"
    ? "xl:grid-cols-[320px_minmax(0,1fr)]"
    : "grid-cols-1"
}`}>
            <div
  id="documents-panel"
  className={`space-y-4 ${activeView === "chat" ? "hidden" : ""}`}
>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">Add documents</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      PDF, DOCX, images and audio
                    </p>
                  </div>
                  <UploadCloud className="text-indigo-700" size={22} />
                </div>

                <label className="mt-5 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-indigo-200 bg-indigo-50 px-4 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-700/[0.08]">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
                    <Plus size={24} />
                  </div>
                  <span className="text-sm font-medium">
                    {uploading ? "Processing documents..." : "Choose files to upload"}
                  </span>
                  <span className="mt-2 text-xs text-slate-500">
                    Select one or more supported files
                  </span>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.docx,.png,.jpg,.jpeg,.bmp,.tiff,.mp3,.wav,.m4a,.flac"
                    className="hidden"
                    disabled={uploading}
                    onChange={(event) => {
                      void uploadFiles(event.target.files);
                      event.currentTarget.value = "";
                    }}
                  />
                </label>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <FileType icon={<FileText size={15} />} label="Documents" />
                  <FileType icon={<FileImage size={15} />} label="Images" />
                  <FileType icon={<FileAudio size={15} />} label="Audio" />
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">Document library</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Files uploaded in this session
                    </p>
                  </div>
                  <FolderOpen size={19} className="text-slate-500" />
                </div>

                {documents.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 py-7 text-center">
                    <Search size={21} className="mx-auto text-slate-500" />
                    <p className="mt-3 text-sm text-slate-500">
                      Your library is empty
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Upload a file to get started
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {documents.map((document) => (
                      <div
                        key={document}
                        className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 p-3"
                      >
                        <FileText
                          size={18}
                          className="shrink-0 text-indigo-700"
                        />
                        <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
  {document}
</span>
<button
  type="button"
  onClick={() => void deleteDocument(document)}
  aria-label={`Delete ${document}`}
  title="Delete document"
  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-600"
>
  <Trash2 size={16} />
</button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <section
  id="chat-panel"
  className={`flex h-[calc(100vh-170px)] min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm xl:min-h-[calc(100vh-170px)] ${
    activeView === "documents" ? "hidden" : ""
  }`}
>
              <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <Bot size={21} />
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold">Ask Cognivault</h3>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Retrieval-augmented generation
                  </p>
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] text-emerald-700">
                  Local
                </span>
              </div>

              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
                {messages.map((message, index) => (
                  <div
                    key={`${message.role}-${index}`}
                    className={`flex gap-3 ${
                      message.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {message.role === "assistant" && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                        <Bot size={17} />
                      </div>
                    )}

                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                        message.role === "user"
                          ? "bg-indigo-600 text-white"
                          : "border border-slate-200 bg-[#f1f3f8] text-slate-600"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{message.content}</p>

                      {!!message.sources?.length && (
                        <div className="mt-4 border-t border-slate-200 pt-3">
                          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Retrieved sources
                          </p>
                          {message.sources.map((source, sourceIndex) => (
                            <div
                              key={`${source.filename}-${sourceIndex}`}
                              className="mb-1 flex items-center gap-2 text-xs text-indigo-700"
                            >
                              <FileText size={13} />
                              <span className="break-all">
                                {source.filename}
                              </span>
                              {typeof source.score === "number" && (
                                <span className="ml-auto shrink-0 text-slate-500">
                                  {source.score.toFixed(2)}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {message.role === "user" && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-xs font-semibold">
                        You
                      </div>
                    )}
                  </div>
                ))}

                {loading && (
                  <div className="flex items-center gap-3 text-sm text-slate-500">
                    <Bot size={18} className="text-indigo-700" />
                    Searching your documents and generating an answer...
                  </div>
                )}
              </div>

              {error && (
                <div className="mx-4 mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-700">
                  <span className="flex-1">{error}</span>
                  <button
                    onClick={() => setError("")}
                    aria-label="Dismiss error"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              <form
                className="border-t border-slate-200 p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void askQuestion();
                }}
              >
                <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-white p-2 focus-within:border-violet-400/40">
                  <textarea
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        event.preventDefault();
                        void askQuestion();
                      }
                    }}
                    placeholder="Ask something about your documents..."
                    rows={2}
                    className="max-h-32 min-h-12 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    disabled={loading || !question.trim()}
                    aria-label="Send question"
                    className="mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Send size={17} />
                  </button>
                </div>
                <p className="mt-2 text-center text-[10px] text-slate-500">
                  Answers depend on the documents currently indexed by the AI
                  service.
                </p>
              </form>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
        {icon}
      </div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}

function FileType({
  icon,
  label,
}: {
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2 py-3 text-slate-500">
      {icon}
      <span className="text-[10px]">{label}</span>
    </div>
  );
}