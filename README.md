# StructExtract

## 📄 Structured Resume Extraction

**StructExtract** is a lightweight Node.js utility that extracts text and maintains the logical structure from PDF and DOCX files (e.g., resumes, reports, manuals) without losing headings, sections, or bullet points.

---

### ✨ Features
- Preserve document hierarchy (headings, sections, lists)
- Supports both **PDF** and **DOCX** formats
- Generates clean JSON output ready for downstream processing (embeddings, similarity search, etc.)
- Minimal dependencies – runs locally with a simple `npm install`
- Configurable via environment variables (`UPLOAD_DIR`, `OUTPUT_DIR`)

---

### 🚀 Quick Start

```bash
# Clone the repo (if you haven't already)
git clone https://github.com/Prasannakulal/StructExtract.git
cd structextract

# Install dependencies
npm install

# Run the server
npm run dev
```

The server exposes a **POST** endpoint `/upload` that accepts a PDF or DOCX file and returns a JSON payload preserving the original document structure.

---

### 📚 Usage Example
```bash
curl -X POST http://localhost:3000/upload \
  -F "file=@/path/to/resume.pdf" \
  -H "Content-Type: multipart/form-data"
```

**Response (pretty‑printed)**
```json
{
  "title": "John Doe",
  "sections": [
    {
      "heading": "Education",
      "content": ["B.Sc. Computer Science – University X, 2018‑2022"]
    },
    {
      "heading": "Experience",
      "content": ["Software Engineer – Company Y (2022‑Present)", "…"]
    }
  ]
}
```

---

### 🛠️ Development
- **Run tests**: `npm test`
- **Add new parsers**: see `src/utils/pdfParser.js` and `src/utils/docxParser.js`
- **Configure**: copy `.env.example` to `.env` and adjust values.

---

### 🤝 Contributing
We welcome contributions! Please fork the repo and open a pull request.

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/awesome-feature`)
3. Commit your changes (`git commit -m "Add awesome feature"`)
4. Push and open a PR

---

### 📄 License
Distributed under the **MIT License**. See `LICENSE` for more information.

---

### 📢 Contact
Created by **Prasanna Kulal** – feel free to open an issue for bugs or feature requests.
