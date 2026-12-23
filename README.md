# DocuMind AI

DocuMind AI is a full-stack document chatbot that combines Gemini with a persistent ChromaDB vector store. Ask questions about your PDFs and text files, see the source documents (and PDF page numbers when available), or switch to general Gemini chat.

The original Streamlit/Python app is preserved in [`legacy-python/`](./legacy-python/).

## Features

- General-purpose Gemini chat and document-grounded chat.
- PDF and TXT upload with file size/type checks and text extraction.
- Text chunking with overlap, Gemini embeddings, and persistent ChromaDB storage.
- Similarity search against the same Gemini embedding model used at ingestion.
- Answers restricted to retrieved excerpts, with explicit abstention when no relevant source is found.
- Document names and PDF page numbers displayed below answers when available.
- Document library, remove-document action, clear-chat action, and responsive desktop/mobile UI.
- Backend-only API key handling and readable API errors.

## Technology

- **Frontend:** React 19, Vite 8, JavaScript, CSS
- **Backend:** Node.js 22+, Express 5, JavaScript REST API
- **Generation and embeddings:** Google GenAI JavaScript SDK (`@google/genai`), Gemini Interactions API, `gemini-embedding-2`
- **Vector storage:** ChromaDB JavaScript client (`chromadb`) connected to a local Chroma server
- **Extraction:** `pdf-parse` for PDF pages, Node.js UTF-8 handling for TXT

Gemini uses the current `@google/genai` SDK. The embedding model is `gemini-embedding-2`; its retrieval task prefix is applied consistently as documented for document and question embeddings. Chroma receives explicit Gemini vectors (`embeddingFunction: null`), so Chroma does not silently use a different embedding model.

## Project structure

```text
.
├── backend/
│   ├── scripts/                 # Gemini connection check
│   ├── src/
│   │   ├── config/              # Environment settings
│   │   ├── controllers/         # REST request handlers
│   │   ├── middleware/          # Upload, validation, and error handling
│   │   ├── routes/              # API routes
│   │   ├── services/            # Gemini, embeddings, documents, Chroma, RAG
│   │   └── utils/
│   ├── test/                    # Focused extraction and chunking tests
│   └── .env.example
├── frontend/
│   └── src/                     # React app and responsive styles
├── legacy-python/               # Original Python app, assets, and README
├── .env.example
└── README.md
```

## Prerequisites

- Node.js **20.19–20.x** or **22.12+** and npm (Node.js 22 LTS recommended).
- Python **3.10+** for running the local ChromaDB server, or Docker.
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

## Installation

Run these commands from the project directory in PowerShell.

### 1. Start ChromaDB

**Python installation (recommended):**

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install chromadb
chroma run --path .\chroma-data --host 127.0.0.1 --port 8000
```

Keep this terminal open while using the app. Chroma stores its persistent database in `chroma-data/`.

If PowerShell blocks environment activation, either allow it for the current terminal with `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` and activate again, or install Chroma in a Python environment that already provides the `chroma` command.

**Docker alternative** (if Docker is installed):

```powershell
docker run --name documind-chroma -p 8000:8000 -v "${PWD}/chroma-data:/data" -e IS_PERSISTENT=TRUE chromadb/chroma
```

### 2. Configure and start the backend

Open a second terminal at the project directory:

```powershell
Copy-Item .env.example backend\.env
notepad backend\.env
```

Set `GEMINI_API_KEY` in `backend\.env` to your own key. Do not put the key in frontend files or commit the `.env` file.

Then install and start the API:

```powershell
Set-Location backend
npm install
npm run dev
```

The API listens at `http://localhost:3001`. To check your Gemini credentials and configured model:

```powershell
npm run check:gemini
```

### 3. Install and start the frontend

Open a third terminal at the project directory:

```powershell
Set-Location frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Vite proxies `/api` requests to the backend.

For a production frontend build:

```powershell
Set-Location frontend
npm run build
```

## Using DocuMind AI

1. Start ChromaDB, the backend, and the frontend.
2. Select **Add documents** and choose one or more PDF or TXT files (maximum 5 per upload; 10 MB per file).
3. Wait for the upload confirmation. The backend extracts text, splits it into overlapping chunks, generates Gemini embeddings, and stores the vectors with document/page metadata in ChromaDB.
4. Choose **Document chat** and ask a question. DocuMind retrieves similar chunks and provides those excerpts to Gemini with instructions to answer only from the documents.
5. Review the source chips below the answer. PDF page numbers appear when the parser can identify them; plain text files have no page numbers.
6. Choose **General chat** for a normal Gemini conversation. **Clear conversation** clears the current chat; use the trash icon next to a library item to remove a document and its chunks.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Backend, Gemini configuration, and Chroma connection status |
| `GET` | `/api/health/gemini` | Makes a live Gemini request to verify the API key/model |
| `GET` | `/api/documents` | List indexed documents |
| `POST` | `/api/documents` | Upload PDF/TXT files (`multipart/form-data`, field `files`) |
| `DELETE` | `/api/documents/:documentId` | Remove a document and its indexed chunks |
| `POST` | `/api/chat` | General or document chat |

## Common issues

- **Gemini is not configured / 401 or 403:** Set a valid `GEMINI_API_KEY` in `backend\.env`, then restart the backend. Run `npm run check:gemini` from `backend/` to verify the live connection.
- **ChromaDB connection error:** Confirm the Chroma server is running on port `8000`. If it uses another host/port, update `CHROMA_URL` in `backend\.env` and restart the API.
- **Upload rejected:** Only PDF/TXT are accepted, at most 5 per request and 10 MB each. Check the extension, file size, and that the PDF is not damaged or password-protected.
- **No extractable text:** Scanned/image-only PDFs need OCR before upload; this app currently extracts selectable PDF text and does not claim OCR support.
- **No answer found:** Check that the document contains selectable text and that the question is supported by its contents. The RAG distance cutoff can be adjusted with `RAG_MAX_DISTANCE` in `backend\.env` (default `0.85`); increasing it retrieves less similar chunks and may reduce answer grounding.
- **Port already in use:** Stop the other process using port `3001`, `5173`, or `8000`, or change `PORT`, the Vite port, or `CHROMA_URL` as appropriate.
- **Embedding quota/model error:** Verify Gemini API access to `gemini-embedding-2` and check API usage limits in Google AI Studio.
- **Windows virtual environment activation is blocked:** Use `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in that terminal, then activate `.venv` again.

## Checks

```powershell
Set-Location backend
npm test
npm run check:gemini
Set-Location ..\frontend
npm run build
```

`npm run check:gemini` performs a real API request and requires your configured API key and network access. Upload, vector persistence, and similarity search also require a running ChromaDB server.

## API references

- [Gemini API embeddings](https://ai.google.dev/gemini-api/docs/embeddings)
- [Gemini API text generation](https://ai.google.dev/gemini-api/docs/text-generation)
- [ChromaDB JavaScript getting started](https://docs.trychroma.com/docs/overview/getting-started)
- [ChromaDB client-server mode](https://docs.trychroma.com/docs/run-chroma/client-server)
- [ChromaDB collection management](https://docs.trychroma.com/docs/collections/manage-collections)
