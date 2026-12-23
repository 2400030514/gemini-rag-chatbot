import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  FileUp,
  Menu,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

const EMPTY_MESSAGES = { general: [], documents: [] };
const suggestions = [
  "Summarize the key ideas",
  "What should I know first?",
  "Find important dates or figures",
];

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const body = await response.json();
      message = body.error || message;
    } catch {
      // Keep the readable generic message when the server does not return JSON.
    }
    throw new Error(message);
  }

  return response.status === 204 ? null : response.json();
}

function App() {
  const [mode, setMode] = useState("documents");
  const [messages, setMessages] = useState(EMPTY_MESSAGES);
  const [documents, setDocuments] = useState([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [health, setHealth] = useState("checking");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const fileInput = useRef(null);
  const chatEnd = useRef(null);
  const activeMessages = messages[mode];

  useEffect(() => {
    let active = true;
    Promise.all([
      requestJson("/api/health"),
      requestJson("/api/documents"),
    ]).then(([status, result]) => {
      if (!active) return;
      setHealth(status.chroma === "available" ? "online" : "offline");
      setDocuments(result.documents);
      if (status.gemini === "missing_api_key") {
        setNotice({ type: "error", text: "Add your Gemini API key to backend/.env to enable chat." });
      } else if (status.chroma !== "available") {
        setNotice({ type: "error", text: "ChromaDB is not running. Start Chroma to load documents and chat." });
      }
    }).catch((error) => {
      if (!active) return;
      setHealth("offline");
      setNotice({ type: "error", text: error.message });
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeMessages, busy]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function refreshDocuments() {
    const result = await requestJson("/api/documents");
    setDocuments(result.documents);
  }

  async function uploadFiles(files) {
    const selected = Array.from(files || []);
    if (!selected.length) return;

    setUploading(true);
    setNotice(null);
    const formData = new FormData();
    selected.forEach((file) => formData.append("files", file));

    try {
      const result = await requestJson("/api/documents", {
        method: "POST",
        body: formData,
      });
      await refreshDocuments();
      setHealth("online");
      setNotice({
        type: "success",
        text: `${result.documents.length} ${result.documents.length === 1 ? "document" : "documents"} ready to search.`,
      });
      setMode("documents");
      setSidebarOpen(false);
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setUploading(false);
    }
  }

  async function removeDocument(document) {
    try {
      await requestJson(`/api/documents/${encodeURIComponent(document.id)}`, {
        method: "DELETE",
      });
      setDocuments((current) => current.filter((item) => item.id !== document.id));
      setNotice({ type: "success", text: `${document.name} removed from your library.` });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    }
  }

  async function sendMessage(value = question) {
    const text = value.trim();
    if (!text || busy) return;

    if (mode === "documents" && !documents.length) {
      setNotice({ type: "error", text: "Upload a PDF or TXT document before asking a document question." });
      return;
    }

    const history = activeMessages.slice(-12).map(({ role, content }) => ({ role, content }));
    setQuestion("");
    setBusy(true);
    setNotice(null);
    setMessages((current) => ({
      ...current,
      [mode]: [...current[mode], { role: "user", content: text }],
    }));

    try {
      const result = await requestJson("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, mode, history }),
      });
      setMessages((current) => ({
        ...current,
        [mode]: [...current[mode], {
          role: "assistant",
          content: result.reply,
          sources: result.sources || [],
        }],
      }));
    } catch (error) {
      setMessages((current) => ({
        ...current,
        [mode]: [...current[mode], { role: "assistant", content: error.message, failed: true }],
      }));
    } finally {
      setBusy(false);
    }
  }

  function clearChat() {
    setMessages((current) => ({ ...current, [mode]: [] }));
    setQuestion("");
  }

  function onComposerKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  const hasMessages = activeMessages.length > 0;

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="mobile-backdrop" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Sparkles size={20} strokeWidth={2.2} /></div>
          <span>DocuMind <b>AI</b></span>
          <button className="icon-button mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={19} /></button>
        </div>

        <button className="new-chat-button" onClick={clearChat}>
          <Plus size={17} /> New conversation
        </button>

        <div className="side-label">YOUR WORKSPACE</div>
        <button className={`mode-link ${mode === "documents" ? "mode-link-active" : ""}`} onClick={() => setMode("documents")}>
          <BookOpen size={17} /> Document chat
          {documents.length > 0 && <span className="count-pill">{documents.length}</span>}
        </button>
        <button className={`mode-link ${mode === "general" ? "mode-link-active" : ""}`} onClick={() => setMode("general")}>
          <MessageCircle size={17} /> General chat
        </button>

        <div className="library-heading">
          <div className="side-label">YOUR LIBRARY <span>{documents.length}</span></div>
          <button className="icon-button add-document" onClick={() => fileInput.current?.click()} aria-label="Upload documents"><Plus size={17} /></button>
        </div>

        <button
          className={`upload-card ${uploading ? "upload-card-busy" : ""}`}
          onClick={() => fileInput.current?.click()}
          disabled={uploading}
        >
          <span className="upload-icon">{uploading ? <span className="mini-spinner" /> : <FileUp size={18} />}</span>
          <span className="upload-copy">
            <b>{uploading ? "Adding documents…" : "Add documents"}</b>
            <small>PDF or TXT · up to 10 MB each</small>
          </span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          multiple
          hidden
          onChange={(event) => {
            uploadFiles(event.target.files);
            event.target.value = "";
          }}
        />

        <div className="document-list">
          {documents.map((document) => (
            <div className="document-row" key={document.id} title={document.name}>
              <span className={`file-icon ${document.name.toLowerCase().endsWith(".pdf") ? "file-icon-pdf" : ""}`}><FileText size={16} /></span>
              <span className="document-info">
                <b>{document.name}</b>
                <small>{document.chunkCount} {document.chunkCount === 1 ? "section" : "sections"}</small>
              </span>
              <button
                className="icon-button remove-document"
                onClick={() => removeDocument(document)}
                aria-label={`Remove ${document.name}`}
                title="Remove document"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {!documents.length && (
            <p className="library-empty">Your documents will appear here once they’re added.</p>
          )}
        </div>

        <div className="sidebar-bottom">
          <div className="privacy-card">
            <ShieldCheck size={17} />
            <span><b>Your files stay yours</b><small>Stored in your local ChromaDB</small></span>
          </div>
          <div className="account-row">
            <div className="account-avatar">D</div>
            <span><b>DocuMind workspace</b><small>Personal library</small></span>
            <ChevronDown size={16} />
          </div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-title">
            <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
            <div>
              <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><b>{mode === "documents" ? "Document chat" : "General chat"}</b></div>
              <div className="page-subtitle">{mode === "documents" ? "Grounded answers from your own knowledge" : "A little help with just about anything"}</div>
            </div>
          </div>
          <div className={`connection-status connection-${health}`}>
            <span className="status-dot" />
            {health === "checking" ? "Connecting" : health === "online" ? "All systems ready" : "Service offline"}
          </div>
        </header>

        <section className={`conversation ${hasMessages ? "conversation-active" : ""}`}>
          {!hasMessages ? (
            <div className="welcome">
              <div className="welcome-eyebrow"><span className="eyebrow-line" /> YOUR AI KNOWLEDGE COMPANION <span className="eyebrow-line" /></div>
              <div className="welcome-orb"><Sparkles size={27} /></div>
              <h1>{mode === "documents" ? <>Your knowledge,<br /><em>in focus.</em></> : <>A clear answer<br /><em>starts here.</em></>}</h1>
              <p>{mode === "documents"
                ? "Bring your documents together and ask the questions that matter. Every answer is grounded in your sources."
                : "Think out loud, explore an idea, or ask for help with your next big thing."}</p>
              {mode === "documents" && documents.length === 0 ? (
                <button className="welcome-upload" onClick={() => fileInput.current?.click()}>
                  <FileUp size={17} /> Upload your first document
                </button>
              ) : (
                <div className="suggestion-grid">
                  {suggestions.map((prompt, index) => (
                    <button className="suggestion-card" key={prompt} onClick={() => sendMessage(prompt)}>
                      <span className={`suggestion-number suggestion-number-${index + 1}`}>0{index + 1}</span>
                      <span>{prompt}</span>
                      <ArrowUp className="suggestion-arrow" size={15} />
                    </button>
                  ))}
                </div>
              )}
              {mode === "documents" && documents.length > 0 && (
                <div className="ready-note"><Check size={15} /> {documents.length} {documents.length === 1 ? "document" : "documents"} ready for your questions</div>
              )}
            </div>
          ) : (
            <div className="message-list">
              {activeMessages.map((message, index) => (
                <article className={`message message-${message.role}`} key={`${mode}-${index}`}>
                  <div className={`message-avatar ${message.role === "assistant" ? "assistant-avatar" : ""}`}>
                    {message.role === "assistant" ? <Sparkles size={16} /> : "Y"}
                  </div>
                  <div className="message-body">
                    <div className="message-author">{message.role === "assistant" ? "DocuMind AI" : "You"} <span>{message.role === "assistant" ? "·  Just now" : ""}</span></div>
                    <p className={message.failed ? "message-failed" : ""}>{message.content}</p>
                    {message.sources?.length > 0 && (
                      <div className="source-list">
                        <div className="source-label"><BookOpen size={13} /> SOURCES</div>
                        {message.sources.map((source, sourceIndex) => (
                          <span className="source-chip" key={`${source.id}-${source.pageNumber ?? "text"}-${sourceIndex}`}>
                            <FileText size={13} /> {source.name}{source.pageNumber ? ` · p. ${source.pageNumber}` : ""}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}
              {busy && (
                <article className="message message-assistant">
                  <div className="message-avatar assistant-avatar"><Sparkles size={16} /></div>
                  <div className="message-body">
                    <div className="message-author">DocuMind AI <span>·  Thinking</span></div>
                    <div className="thinking-indicator"><i /><i /><i /></div>
                  </div>
                </article>
              )}
              <div ref={chatEnd} />
            </div>
          )}
        </section>

        <div className="composer-wrap">
          {notice && (
            <div className={`notice notice-${notice.type}`} role="status">
              {notice.type === "success" ? <Check size={16} /> : <span className="notice-mark">!</span>}
              <span>{notice.text}</span>
              <button onClick={() => setNotice(null)} aria-label="Dismiss message"><X size={15} /></button>
            </div>
          )}
          {hasMessages && (
            <div className="composer-tools">
              <span>{mode === "documents" ? "Answers are grounded in your library" : "General chat"}</span>
              <button onClick={clearChat}><Trash2 size={13} /> Clear conversation</button>
            </div>
          )}
          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
          >
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={onComposerKeyDown}
              placeholder={mode === "documents" ? "Ask anything about your documents…" : "Ask me anything…"}
              rows={1}
              maxLength={4000}
              aria-label="Message DocuMind AI"
              disabled={busy}
            />
            <div className="composer-bottom">
              <span className="composer-hint"><span className="keyboard-key">↵</span> to send <span className="hint-divider">·</span> <span className="keyboard-key">⇧ ↵</span> new line</span>
              <button className="send-button" type="submit" disabled={!question.trim() || busy} aria-label="Send message">
                <ArrowUp size={18} />
              </button>
            </div>
          </form>
          <div className="disclaimer">
            <ShieldCheck size={13} /> {mode === "documents" ? "DocuMind answers only from your uploaded sources." : "AI can make mistakes. Check important information."}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
