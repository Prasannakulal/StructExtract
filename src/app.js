import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import { parsePDF } from './utils/pdfParser.js';
import { parseDOCX } from './utils/docxParser.js';
import { extractSections } from './utils/sectionExtractor.js';

const app = express();

// Enable CORS and JSON body parsing
app.use(cors());
app.use(express.json());

const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Set up Multer disk storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    // Generate a unique filename to avoid collision, preserving original extension
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

// File filter to enforce PDF and DOCX only
const fileFilter = (req, file, cb) => {
  const allowedExtensions = ['.pdf', '.docx'];
  const allowedMimeTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

  const ext = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype;

  const isAllowedExt = allowedExtensions.includes(ext);
  const isAllowedMime = allowedMimeTypes.includes(mime) || (mime === 'application/octet-stream' && isAllowedExt);

  if (isAllowedExt && isAllowedMime) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF and DOCX files are allowed.'), false);
  }
};

// Configure upload limits (10MB)
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

/**
 * POST /upload
 * Accepts multiple resume files under the field name 'resumes'
 */
app.post('/upload', upload.any(), async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No files uploaded.' });
  }

  const results = [];

  for (const file of req.files) {
    const ext = path.extname(file.originalname).toLowerCase();
    let text = '';
    let success = false;
    let errorMsg = null;
    let sections = null;

    try {
      if (ext === '.pdf') {
        text = await parsePDF(file.path);
        success = true;
      } else if (ext === '.docx') {
        text = await parseDOCX(file.path);
        success = true;
      } else {
        throw new Error('Unsupported file extension');
      }
      
      sections = extractSections(text);
    } catch (err) {
      errorMsg = err.message;
    }

    results.push({
      originalName: file.originalname,
      savedPath: file.path,
      success,
      error: errorMsg,
      sections
    });
  }

  res.json({
    message: `${req.files.length} file(s) processed.`,
    results
  });
});

// Global error handler for Multer and general errors
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  } else if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

export default app;
