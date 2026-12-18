"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AudioLines, Bot, Check, ChevronDown, FileAudio, FileImage,
  FileText, FolderOpen, LayoutGrid, MessageSquare, Plus, Search, Send,
  ShieldCheck, Sparkles, Trash2, UploadCloud, X, PanelLeftClose,
  Command, ArrowUpRight, MoreHorizontal
} from "lucide-react";

const API_URL = "http://127.0.0.1:8000";

type Source = { filename: string; score?: number };
type Message = { role: "user" | "assistant"; content: string; sources?: Source[] };
type View = "workspace" | "documents" | "chat";

function fileKind(filename: string) {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (["png", "jpg", "jpeg", "bmp", "tiff", "webp"].includes(ext || "")) return "image";
  if (["wav", "mp3", "m4a", "flac"].includes(ext || "")) return "audio";
  return "document";
}

function FileGlyph({ filename, size = 17 }: { filename: string; size?: number }) {
  const kind = fileKind(filename);
  if (kind === "image") return <FileImage size={size} />;
  if (kind === "audio") return <FileAudio size={size} />;
  return <FileText size={size} />;
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([{
    role: "assistant",
    content: "Welcome to Cognivault. Your documents stay in your local workspace. Upload a file or ask a question to begin exploring your knowledge base.",
  }]);
  const [activeView, setActiveView] = useState<View>("workspace");
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [documents, setDocuments] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [dragging, setDragging] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  async function refreshDocuments() {
    try {
      const response = await fetch(`${API_URL}/documents`);
      if (!response.ok) throw new Error("Could not load indexed documents.");
      const data = await response.json();
      setDocuments(Array.isArray(data.documents) ? data.documents.map((d: { filename: string }) => d.filename) : []);
    } catch (err) {
      console.error("Document library:", err);
    }
  }

  useEffect(() => { void refreshDocuments(); }, []);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  async function uploadFiles(files: FileList | File[] | null) {
    if (!files?.length) return;
    setUploading(true);
    setError("");
    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append("file", file);
      try {
        const response = await fetch(`${API_URL}/documents/upload`, { method: "POST", body: formData });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || `Could not upload ${file.name}`);
        await refreshDocuments();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed. Check that the AI service is running.");
      }
    }
    setUploading(false);
  }

  async function askQuestion() {
    const prompt = question.trim();
    if (!prompt || loading) return;
    setMessages((previous) => [...previous, { role: "user", content: prompt }]);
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
      if (!response.ok) throw new Error(data.detail || "Could not generate an answer.");
      setMessages((previous) => [...previous, { role: "assistant", content: data.answer, sources: data.sources || [] }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect to the AI service.");
    } finally {
      setLoading(false);
    }
  }

  async function deleteDocument(filename: string) {
    if (!window.confirm(`Delete "${filename}" and remove its indexed content?`)) return;
    setError("");
    try {
      const response = await fetch(`${API_URL}/documents/${encodeURIComponent(filename)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not delete document.");
      setDocuments((previous) => previous.filter((item) => item !== filename));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the document.");
    }
  }

  const filteredDocuments = useMemo(
    () => documents.filter((name) => name.toLowerCase().includes(filter.toLowerCase())),
    [documents, filter]
  );

  const navItems: { id: View; label: string; icon: typeof LayoutGrid }[] = [
    { id: "workspace", label: "Overview", icon: LayoutGrid },
    { id: "documents", label: "Library", icon: FolderOpen },
    { id: "chat", label: "Ask AI", icon: MessageSquare },
  ];

  return (
    <main className="cv-shell">
      <aside className="cv-sidebar">
        <div className="cv-brand">
          <div className="cv-brand-mark"><AudioLines size={21} strokeWidth={1.8} /></div>
          <div><div className="cv-brand-name">cognivault<span>.</span></div><div className="cv-brand-sub">PRIVATE KNOWLEDGE SYSTEM</div></div>
        </div>

        <div className="cv-workspace-switch">
          <div className="cv-workspace-avatar">CV</div>
          <div className="cv-workspace-copy"><strong>Personal workspace</strong><span>Local environment</span></div>
          <ChevronDown size={15} />
        </div>

        <div className="cv-nav-label">WORKSPACE</div>
        <nav className="cv-nav">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setActiveView(id)} className={`cv-nav-item ${activeView === id ? "active" : ""}`}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              {id === "documents" && <span className="cv-nav-count">{documents.length}</span>}
            </button>
          ))}
        </nav>

        <div className="cv-sidebar-library">
          <div className="cv-nav-label">YOUR LIBRARY <span>{documents.length}</span></div>
          {documents.slice(0, 5).map((doc) => (
            <button key={doc} className="cv-mini-file" onClick={() => setActiveView("documents")} title={doc}>
              <span className={`cv-file-icon ${fileKind(doc)}`}><FileGlyph filename={doc} size={14} /></span>
              <span>{doc}</span>
            </button>
          ))}
          {documents.length === 0 && <p className="cv-sidebar-empty">Your library is waiting for its first document.</p>}
          {documents.length > 5 && <button className="cv-see-all" onClick={() => setActiveView("documents")}>View all documents <ArrowUpRight size={13} /></button>}
        </div>

        <div className="cv-sidebar-bottom">
          <div className="cv-privacy-card">
            <div className="cv-privacy-icon"><ShieldCheck size={16} /></div>
            <div><strong>Private by design</strong><span>Processed on this machine</span></div>
            <span className="cv-live-dot" />
          </div>
          <div className="cv-version"><span>COGNIVAULT AI</span><span>v1.0.0</span></div>
        </div>
      </aside>

      <section className="cv-main">
        <header className="cv-topbar">
          <div className="cv-breadcrumb"><span>Workspace</span><span className="cv-slash">/</span><strong>{activeView === "workspace" ? "Overview" : activeView === "documents" ? "Document library" : "AI assistant"}</strong></div>
          <div className="cv-topbar-right"><div className="cv-status"><span className="cv-live-dot" /> LOCAL ENGINE</div><div className="cv-topbar-divider" /><div className="cv-avatar">A</div></div>
        </header>

        <div className="cv-content">
          {activeView !== "chat" && (
            <div className="cv-page-heading">
              <div><div className="cv-eyebrow">YOUR PRIVATE KNOWLEDGE SPACE</div><h1>{activeView === "documents" ? "Document library" : "Good to see you."}</h1><p>{activeView === "documents" ? "Manage and explore the files in your knowledge base." : "Bring your files together. Find meaning across every document."}</p></div>
              <div className="cv-heading-meta"><span className="cv-heading-meta-label">INDEXED DOCUMENTS</span><strong>{String(documents.length).padStart(2, "0")}</strong></div>
            </div>
          )}

          {activeView === "workspace" && (
            <div className="cv-overview-grid">
              <section className="cv-panel cv-upload-panel">
                <div className="cv-panel-heading"><div><div className="cv-section-kicker">01 / INGESTION</div><h2>Add to your vault</h2><p>Bring knowledge into your private workspace.</p></div><div className="cv-panel-symbol"><UploadCloud size={19} /></div></div>
                <label className={`cv-dropzone ${dragging ? "dragging" : ""}`} onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(e) => { e.preventDefault(); setDragging(false); void uploadFiles(e.dataTransfer.files); }}>
                  <input type="file" multiple accept=".pdf,.docx,.png,.jpg,.jpeg,.bmp,.tiff,.mp3,.wav,.m4a,.flac" disabled={uploading} onChange={(e) => { void uploadFiles(e.target.files); e.currentTarget.value = ""; }} />
                  <div className="cv-upload-orbit"><UploadCloud size={23} /></div>
                  <strong>{uploading ? "Processing your files…" : "Drop files to begin"}</strong>
                  <span>or <em>browse your computer</em></span>
                  <small>PDF · DOCX · IMAGES · AUDIO</small>
                </label>
                <div className="cv-upload-foot"><ShieldCheck size={14} /><span>Your files are processed locally and remain in your environment.</span></div>
              </section>

              <section className="cv-panel cv-library-panel">
                <div className="cv-panel-heading"><div><div className="cv-section-kicker">02 / KNOWLEDGE BASE</div><h2>Recently indexed</h2><p>Your documents, ready to be explored.</p></div><button className="cv-text-action" onClick={() => setActiveView("documents")}>View library <ArrowUpRight size={14} /></button></div>
                {documents.length ? <div className="cv-file-list">{documents.slice(0, 5).map((doc, i) => <div className="cv-file-row" key={doc}><span className={`cv-file-icon large ${fileKind(doc)}`}><FileGlyph filename={doc} size={18} /></span><div className="cv-file-info"><strong title={doc}>{doc}</strong><span>{fileKind(doc) === "audio" ? "Audio file" : fileKind(doc) === "image" ? "Image document" : "Text document"}</span></div><span className="cv-indexed"><Check size={12} /> INDEXED</span><button className="cv-icon-button danger" onClick={() => void deleteDocument(doc)} aria-label={`Delete ${doc}`}><Trash2 size={15} /></button></div>)}</div> : <div className="cv-empty-library"><FolderOpen size={25} /><strong>No documents indexed yet</strong><span>Upload a file to start building your knowledge base.</span></div>}
              </section>

              <section className="cv-callout"><div className="cv-callout-icon"><Sparkles size={18} /></div><div><div className="cv-section-kicker">03 / INTELLIGENCE</div><h2>Knowledge, connected.</h2><p>Ask questions across your files. Cognivault retrieves relevant passages and builds answers grounded in your documents.</p></div><button onClick={() => setActiveView("chat")} className="cv-callout-button">Open assistant <ArrowUpRight size={15} /></button></section>
            </div>
          )}

          {activeView === "documents" && (
            <section className="cv-panel cv-documents-page">
              <div className="cv-library-toolbar"><div><div className="cv-section-kicker">KNOWLEDGE BASE</div><h2>All documents <span>{documents.length}</span></h2></div><label className="cv-search"><Search size={15} /><input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a document…" /></label></div>
              {filteredDocuments.length ? <div className="cv-file-list full">{filteredDocuments.map((doc) => <div className="cv-file-row" key={doc}><span className={`cv-file-icon large ${fileKind(doc)}`}><FileGlyph filename={doc} size={18} /></span><div className="cv-file-info"><strong title={doc}>{doc}</strong><span>{fileKind(doc) === "audio" ? "Audio file" : fileKind(doc) === "image" ? "Image document" : "Text document"} · Indexed in local vault</span></div><span className="cv-indexed"><Check size={12} /> INDEXED</span><button className="cv-icon-button danger" onClick={() => void deleteDocument(doc)} aria-label={`Delete ${doc}`}><Trash2 size={15} /></button></div>)}</div> : <div className="cv-empty-library"><FolderOpen size={25} /><strong>{documents.length ? "No matching documents" : "Your library is empty"}</strong><span>{documents.length ? "Try a different search term." : "Return to Overview to upload your first file."}</span></div>}
            </section>
          )}

          {activeView === "chat" && <div className="cv-chat-heading"><div><div className="cv-eyebrow">03 / INTELLIGENCE ENGINE</div><h1>Ask your knowledge base.</h1><p>Answers grounded in the documents you have indexed.</p></div><div className="cv-chat-model"><span className="cv-live-dot" /> LOCAL MODEL <span className="cv-model-sep">·</span> RAG</div></div>}

          {activeView !== "documents" && (
            <section className={`cv-assistant ${activeView === "chat" ? "chat-full" : ""}`}>
              <div className="cv-assistant-top"><div className="cv-assistant-title"><div className="cv-assistant-mark"><AudioLines size={19} /></div><div><strong>Cognivault assistant</strong><span>Document-grounded conversation</span></div></div><div className="cv-assistant-top-right"><span><span className="cv-live-dot" /> READY</span><button className="cv-icon-button" title="Assistant options"><MoreHorizontal size={18} /></button></div></div>
              <div className="cv-messages">
                {messages.map((message, index) => <div key={`${message.role}-${index}`} className={`cv-message ${message.role}`}>
                  {message.role === "assistant" && <div className="cv-message-mark"><AudioLines size={16} /></div>}
                  <div className="cv-message-body">
                    <div className="cv-message-author">{message.role === "assistant" ? "COGNIVAULT" : "YOU"} <span>{message.role === "assistant" ? "· RESPONSE" : "· QUERY"}</span></div>
                    <div className="cv-message-content">{message.content}</div>
                    {!!message.sources?.length && <div className="cv-sources"><div className="cv-sources-title">RETRIEVED FROM YOUR VAULT <span>{message.sources.length} SOURCES</span></div>{message.sources.map((source, i) => <div className="cv-source-row" key={`${source.filename}-${i}`}><FileGlyph filename={source.filename} size={14} /><span>{source.filename}</span>{typeof source.score === "number" && <strong>{source.score.toFixed(2)}</strong>}</div>)}</div>}
                  </div>
                </div>)}
                {loading && <div className="cv-message assistant"><div className="cv-message-mark pulse"><AudioLines size={16} /></div><div className="cv-message-body"><div className="cv-message-author">COGNIVAULT <span>· THINKING</span></div><div className="cv-thinking"><i /><i /><i /> Searching indexed passages and composing an answer…</div></div></div>}
                <div ref={chatEndRef} />
              </div>
              {error && <div className="cv-error"><span>{error}</span><button onClick={() => setError("")}><X size={14} /></button></div>}
              <form className="cv-composer" onSubmit={(e) => { e.preventDefault(); void askQuestion(); }}>
                <div className="cv-composer-box"><textarea value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void askQuestion(); } }} placeholder="Ask anything about your documents…" rows={2} /><button type="submit" disabled={loading || !question.trim()} aria-label="Send question"><Send size={17} /></button></div>
                <div className="cv-composer-foot"><span><Command size={11} /> ENTER TO SEND <span className="cv-key-sep">·</span> SHIFT + ENTER FOR NEW LINE</span><span>GROUNDED IN YOUR DOCUMENTS</span></div>
              </form>
            </section>
          )}
          <footer className="cv-footer"><span>COGNIVAULT <b>·</b> PRIVATE DOCUMENT INTELLIGENCE</span><span><ShieldCheck size={12} /> LOCAL-FIRST PROCESSING</span></footer>
        </div>
      </section>
    </main>
  );
}
