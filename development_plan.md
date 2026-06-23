# AI-Powered Resume Scanner Development Plan & Learning Guide

*12-week phased plan · 6 phases · Full-stack Node.js + React + Claude AI*
*Designed for developers switching to backend and AI engineering roles*

## PROJECT OVERVIEW
This document is a structured, phase-by-phase development and learning guide for building a mass resume scanner that uses RAG-inspired vector similarity combined with Claude AI for enrichment, reranking, and explanation generation. Each phase builds on the previous one, introducing concepts progressively so that by the end you have both a working production system and deep understanding of every component — suitable for interview discussion at a senior level.

## TECHNOLOGY STACK

| Layer | Technology | Purpose |
|-------|------------|---------|
| Runtime | Node.js 20 (ESM) | Server-side JavaScript with native ES modules |
| API | Express.js | HTTP routing, middleware, file upload handling |
| File parsing | PyMuPDF + Tesseract OCR (Python), mammoth | Extract raw text from PDF (including scanned) and DOCX files |
| Embeddings | @xenova/transformers | Local all-MiniLM-L6-v2 model, no API cost |
| AI enrichment | Claude API (Anthropic) | JD enrichment, entity extraction, reranking |
| Frontend | React + recharts | Upload UI, live streaming dashboard, score charts |
| Logging | Winston | Structured JSON logs with per-phase timing |
| Deployment | Railway + Vercel | Docker API deploy (with Python/Tesseract) + static React hosting |

## TIMELINE SUMMARY

| Phase | Title | Duration | Focus |
|-------|-------|----------|-------|
| Phase 1 | Project Foundation & File Parsing | Week 1–2 | File I/O & parsing |
| Phase 2 | Embeddings & Vector Similarity | Week 3–4 | Embeddings & scoring |
| Phase 3 | AI Enrichment Layer | Week 5–6 | AI enrichment |
| Phase 4 | AI Reranker & Explanation Engine | Week 7–8 | AI reranking |
| Phase 5 | Express API & Streaming Responses | Week 9–10 | REST API & streaming |
| Phase 6 | React Dashboard & Deployment | Week 11–12 | Frontend & deployment |

## INTERVIEW READINESS BY PHASE

* **After Phase 1:** File parsing pipelines, async I/O, multipart HTTP, text normalisation
* **After Phase 2:** Vector embeddings, cosine similarity, semantic search — rare in frontend devs switching roles
* **After Phase 3:** LLM prompt engineering, structured JSON extraction, hybrid scoring systems
* **After Phase 4:** Reranker pattern (used by Google/industry), grounded AI explanations, resilience patterns
* **After Phase 5:** Production API design, SSE streaming, job queues, structured observability
* **After Phase 6:** Full-stack deployment, Docker, live project URL to demonstrate in interviews

---

## PHASE 1: Project Foundation & File Parsing (Week 1–2)

**Objective:** Set up the project scaffold, understand file I/O patterns, and reliably extract raw text from PDF and DOCX resumes using a Python-based PyMuPDF/Tesseract OCR helper and Node.js libraries.

### TASKS

* **Project scaffold & tooling [INFRA]**
  Initialise a Node.js ESM project, configure Express, define folder structure, manage environment variables with dotenv, set up ESLint and Prettier.
  *You learn:* project structure decisions, why ESM over CommonJS, how .env files protect secrets from version control.

* **PDF text extraction (Python helper) [BUILD]**
  Write a Python helper script using `PyMuPDF` (for digital text) and `Tesseract OCR` (via `pytesseract` for image-only/scanned pages) to extract raw text. Invoke this helper script from Node.js using `child_process`. Handle multi-page and corrupted PDFs gracefully.
  *You learn:* child process communication, invoking Python from Node.js, managing system-level OCR dependencies (Tesseract), digital vs. scanned PDF extraction strategies.

* **DOCX text extraction [BUILD]**
  Use `mammoth` to extract raw text from Word documents, stripping all formatting and returning clean plain text.
  *You learn:* XML-based file formats, how DOCX structure differs from PDF internally.

* **Multer file upload middleware [BUILD]**
  Accept multiple file uploads via multipart/form-data. Store to `/uploads`, validate file types (PDF/DOCX only), enforce file size limits.
  *You learn:* multipart HTTP protocol, middleware pattern in Express, defensive file validation.

* **Resume section extractor [BUILD]**
  Parse raw resume text into sections — skills, experience, education, summary — using heading regex patterns. Return a structured object.
  *You learn:* regular expressions, text heuristics, why NLP on unstructured documents is inherently imperfect.

### TEST PLAN
— Extract text from 5 real PDF resumes. Print raw text to console and verify content is readable and complete. (`node test-parse.js resume.pdf`)
— Test with a scanned-only PDF (image-only/no text layer). Confirm the OCR pipeline successfully runs and extracts the text instead of returning empty text.
— Upload 10 resumes via Postman to `POST /upload`. Confirm all files appear in the `/uploads` folder.
— Run section extractor on 3 different resume formats. Verify skills, experience, and education are correctly separated.
— Upload a `.exe` file renamed to `.pdf`. Confirm a 400 error is returned with the message "Invalid file type".

---

## PHASE 2: Embeddings & Vector Similarity (Week 3–4)

**Objective:** Understand what embeddings are at a conceptual level, generate them locally with no API cost, and compute cosine similarity scores entirely in memory.

### TASKS

* **Understand embedding theory [BUILD]**
  Study the `all-MiniLM-L6-v2` model card. Grasp the core idea: text maps to a 384-dimensional vector; similar text lands near each other in that space.
  *You learn:* vector space models, why "React developer" and "frontend engineer" end up geometrically close.

* **Integrate @xenova/transformers [BUILD]**
  Load the local embedding model via the Xenova pipeline, embed a test string, print the 384-dim array. Cache the pipeline singleton so it loads once.
  *You learn:* model loading lifecycle, singleton pattern in Node.js, why the first call is slow (model download and warm-up).

* **Embed JD sections separately [BUILD]**
  Split the job description into skills, role, and requirements sections and embed each individually, storing results as a keyed map.
  *You learn:* why section-level embeddings produce better matching than whole-document embeddings.

* **Cosine similarity function [BUILD]**
  Implement `cosineSimilarity(vecA, vecB)` from scratch using dot product divided by product of magnitudes. Normalise output to a 0–100 score.
  *You learn:* dot products, vector magnitude, why normalised vectors reduce cosine similarity to a simple formula.

* **Section-weighted scorer [BUILD]**
  For each resume section, compute similarity versus the corresponding JD section. Multiply by weight (Skills 40%, Experience 35%, Education 15%, Summary 10%) and sum.
  *You learn:* weighted aggregation, how tuning weights shifts ranking behaviour for different role types.

### TEST PLAN
— Embed "React developer with 5 years experience" and "Frontend engineer, 5 yrs React". Print similarity — should be above 0.85. (`node test-embed.js`)
— Embed "React developer" and "Java backend engineer". Cosine similarity should be below 0.5.
— Score 5 resumes against a frontend JD. Manually verify the most relevant resume ranks first.
— Time the embedding of 50 resumes. Should complete under 60 seconds on a standard laptop.
— Change weights to Skills 60%, rest 40%. Re-score the same 5 resumes and observe how the ranking shifts.

---

## PHASE 3: AI Enrichment Layer (Week 5–6)

**Objective:** Integrate the Claude API to extract structured entities from job descriptions and resumes, and learn to engineer prompts that return reliable JSON output.

### TASKS

* **Claude API setup & error handling [AI]**
  Install `@anthropic-ai/sdk`, configure `ANTHROPIC_API_KEY` via `.env`, make a test completion call, and implement structured error handling for API failures and rate limits.
  *You learn:* API key management, SDK patterns, defensive error handling for third-party dependencies.

* **JD enrichment prompt [AI]**
  Write a prompt that extracts `must_have_skills`, `nice_to_have_skills`, `seniority`, `min_years_experience`, and `domain` as a JSON object. Handle vague or poorly written JDs.
  *You learn:* prompt engineering fundamentals, why JSON output requires explicit schema instructions, how to validate LLM-returned JSON.

* **Resume entity extractor prompt [AI]**
  Prompt Claude to extract `skills[]`, `years_experience`, `job_titles[]`, and `achievements[]` from resume text. Normalise synonyms (e.g. Node.js vs Node).
  *You learn:* entity extraction, why LLMs handle synonym resolution better than keyword matching or regex.

* **Boolean must-have gate [BUILD]**
  After entity extraction, check whether `must_have_skills` from the JD appear in resume skills. Instantly disqualify non-matching resumes before the embedding step.
  *You learn:* pre-filtering patterns, why eliminating obvious mismatches before expensive compute is a standard production technique.

* **Hybrid scorer v2 [BUILD]**
  Blend vector similarity (40%) with keyword overlap (35%) and experience match (25%). All three signals contribute independently to the final score.
  *You learn:* multi-signal feature engineering, why single-signal scoring is fragile against edge cases.

### TEST PLAN
— Pass a real job description to `enrichJD()`. Print the result and verify `must_have_skills` are accurate and complete. (`node test-jd-enrich.js`)
— Run `enrichResume()` on three resume styles: fresh graduate, senior engineer, and career switcher. Verify extracted entities are sensible.
— Create a resume that is missing a declared must-have skill. Confirm it is disqualified before the embedding step runs.
— Log token usage for each Claude API call. Calculate estimated cost per 100 resumes scanned.
— Compare Phase 2 pure-vector rankings with Phase 3 hybrid rankings on the same 5 resumes. The hybrid should surface more relevant candidates.

---

## PHASE 4: AI Reranker & Explanation Engine (Week 7–8)

**Objective:** Use the LLM to deeply evaluate only the top-N candidates and generate auditable, evidence-grounded hire or skip reasoning for each.

### TASKS

* **Reranker prompt design [AI]**
  Prompt Claude to read the full resume text alongside a JD summary and return a structured object: `score` (0–100), `hire_recommendation`, `strengths[]`, `gaps[]`, and a `one_line_summary`.
  *You learn:* zero-shot evaluation prompting, how to engineer prompts for consistent structured output from a generative model.

* **Funnel pattern: rerank top 20 only [BUILD]**
  Sort candidates by hybrid score, slice the top 20, and run the Claude reranker on each in parallel with `Promise.all()`. Blend AI score (70%) with hybrid score (30%).
  *You learn:* the funnel pattern — cheap filters run first, expensive AI calls run last. Standard in all production ML systems.

* **Explanation generator [AI]**
  For each top candidate, generate a paragraph citing specific evidence from the resume: why to hire (quantified achievements, relevant companies) and what gaps exist versus the JD.
  *You learn:* grounded generation, how to instruct an LLM to cite evidence rather than produce generic output.

* **Rate limit handling & retry logic [BUILD]**
  Implement exponential backoff for Claude API 429 errors. Add a request queue to throttle parallel calls on large batches.
  *You learn:* resilience patterns, why rate limits exist, queue-based throttling as an alternative to naive parallel requests.

* **Result aggregator [BUILD]**
  Merge the hybrid score, AI score, entity data, and explanation into a single clean result object per candidate. Produce the final sorted list.
  *You learn:* data merging strategies, output schema design for consumer-friendly API responses.

### TEST PLAN
— Rerank 5 candidates with intentional edge cases: overqualified, career switcher, and impressive company names. Verify AI reasoning is sensible and specific.
— Inspect the explanation for a "strong hire" result. It must cite at least 2 specific facts from the resume, not generic praise.
— Simulate a Claude 429 error by briefly using an invalid API key. Confirm retry logic fires and the request eventually resolves or returns a clean error.
— Run the reranker on 20 candidates. Total wall-clock time should be under 45 seconds with parallel API calls.
— Calculate the total API cost for a full 100-resume scan end-to-end. Target: under $0.50 per scan.

---

## PHASE 5: Express API & Streaming Responses (Week 9–10)

**Objective:** Build a production-grade REST API with full input validation, Server-Sent Events streaming for live progress, structured logging, and optional job queue support.

### TASKS

* **Full scan endpoint [BUILD]**
  `POST /scan` accepts a JD and resume batch, orchestrates the full pipeline (parse → embed → hybrid → AI rerank → explain), and returns a complete JSON response.
  *You learn:* orchestrating multi-step async pipelines, error propagation across pipeline stages, response shaping.

* **SSE streaming endpoint [BUILD]**
  `POST /scan/stream` uses Server-Sent Events to push each scored candidate to the client as it is processed. The client sees live progress rather than waiting.
  *You learn:* SSE versus WebSockets, why streaming UX is critical for operations that take 20–60 seconds.

* **Input validation middleware [BUILD]**
  Validate file count, file types, JD presence, and maximum resume size. Return structured error objects with actionable messages for every failure case.
  *You learn:* validation-first API design, why you never trust client input regardless of frontend constraints.

* **Job queue with Bull (optional) [INFRA]**
  For batches of 50+ resumes, queue scan jobs with Bull and Redis. Return a job ID immediately; clients poll for status. Prevents HTTP request timeouts.
  *You learn:* async job queue architecture, why synchronous HTTP is unsuitable for long-running batch operations.

* **Structured logging with Winston [INFRA]**
  Add JSON-structured logging for per-phase timing, token usage, error events, and request metadata. Output to console and rotating log files.
  *You learn:* observability fundamentals, why console.log is insufficient in production, how structured logs enable automated monitoring.

### TEST PLAN
— Full integration test: POST a real JD and 10 real resumes. Verify the ranked JSON output is correct and complete. (`curl -X POST /scan -F "jd=@jd.pdf" -F "resumes=@r1.pdf"`)
— Test the streaming endpoint with EventSource in a browser. Candidates must appear one by one as each is processed, not all at once.
— Send edge-case inputs: 0 resumes, no JD, a 50 MB PDF, and a `.exe` disguised as `.pdf`. Each must return a specific 400 error with a clear message.
— Load test with k6 at 5 concurrent `/scan` requests, each with 20 resumes. Measure and record p95 response time.
— After a scan, inspect Winston JSON log output. Verify each pipeline phase is logged with timing in milliseconds and Claude token counts.

---

## PHASE 6: React Dashboard & Deployment (Week 11–12)

**Objective:** Build a React frontend to visualise results in real time, containerise and deploy the full stack, and produce portfolio-ready documentation.

### TASKS

* **React file upload UI [BUILD]**
  Build a drag-and-drop zone for JD and resume batch upload using `react-dropzone`. Show per-file progress indicators and accepted/rejected feedback.
  *You learn:* File drag-and-drop browser APIs, controlled file inputs in React, UX patterns for bulk upload.

* **Live results dashboard with SSE [BUILD]**
  Consume the streaming endpoint via EventSource. Render candidate cards progressively as each result arrives. Show score bars and recommendation badges.
  *You learn:* SSE consumption in React with useEffect, progressive rendering patterns, real-time UI state management.

* **Score breakdown visualiser [BUILD]**
  For each candidate, render a bar chart of section scores (skills, experience, education) using `recharts`. Show weighted contribution per dimension.
  *You learn:* data visualisation in React, mapping backend score objects to chart-ready data structures.

* **Candidate comparison view [BUILD]**
  Allow selection of 2–3 candidates for a side-by-side comparison. Highlight cells where each candidate wins versus the others.
  *You learn:* complex multi-selection state management, comparative table UI patterns.

* **Deploy to Railway and Vercel [DEPLOY]**
  Dockerise the Express API (ensuring the Dockerfile installs Python, PyMuPDF dependencies, and Tesseract OCR), deploy to Railway with environment variables. Deploy the React app to Vercel. Configure CORS headers and connect production domains.
  *You learn:* Docker multi-runtime setup (Node.js + Python + system binaries like Tesseract), environment-specific configuration, CORS in production versus development.

### TEST PLAN
— Upload 5 resumes via the drag-and-drop UI. Verify the progress bar updates per file and all files are accepted and listed correctly.
— Watch the streaming dashboard during a live scan. Candidate cards must appear progressively, not all rendered at once after the scan completes.
— Open the dashboard at 375 px viewport width (mobile). Verify no horizontal overflow, all cards stack correctly, and text remains readable.
— Deploy to Railway. Hit the live production API from a separate machine using Postman and verify the full end-to-end scan works correctly.
— Ask two non-technical people to use the UI without instruction. They should be able to upload, view results, and understand the hire recommendation without help.

---

## GENERAL GUIDANCE

**Do not skip the test plan**
The test plan at the end of each phase enforces the discipline of proving each component works before building on top of it. This is how professional engineering teams work. A manual `node test-file.js` is sufficient for early phases — you do not need a full test framework until Phase 5.

**Four concepts that will elevate your interviews**
1. The **embedding concept** in Phase 2 clicks the moment you print two semantically similar sentences and see a cosine similarity of 0.91.
2. The **funnel pattern** in Phase 4 — cheap filters first, expensive AI last — is used by every production ML system.
3. **SSE streaming** in Phase 5 demystifies long-running API responses.
4. **Docker deployment** in Phase 6 removes the "DevOps is scary" perception that most frontend-to-backend switchers carry.

**Cost management**
The local embedding model (`@xenova/transformers`) is completely free. All costs come from Claude API calls, which only run in Phases 3 and 4. With the funnel pattern keeping AI calls to the top 20 candidates, total cost per 100-resume scan should remain under $0.50. Always log token usage per call so you can track and optimise.

**Building for your portfolio**
After Phase 6 you will have a live deployed URL, a GitHub repository with a detailed README, and the ability to walk through every architectural decision in an interview. The combination of vector similarity, structured AI prompting, streaming APIs, and deployment covers the majority of concepts tested in senior full-stack and AI engineering interviews.