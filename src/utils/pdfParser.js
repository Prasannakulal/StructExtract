import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Parses a PDF file using the Python PyMuPDF + Tesseract OCR helper script.
 * @param {string} filePath - Absolute path to the PDF file.
 * @returns {Promise<string>} - Extracted text content.
 */
export function parsePDF(filePath) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, '../scripts/parse_pdf.py');
    
    // Spawn python3 child process
    const pythonProcess = spawn('python3', [scriptPath, filePath]);
    
    let stdoutData = '';
    let stderrData = '';
    
    pythonProcess.stdout.on('data', (data) => {
      stdoutData += data.toString();
    });
    
    pythonProcess.stderr.on('data', (data) => {
      stderrData += data.toString();
    });
    
    pythonProcess.on('close', (code) => {
      if (code !== 0) {
        return reject(
          new Error(`PDF parsing failed (exit code ${code}). Details: ${stderrData.trim()}`)
        );
      }
      resolve(stdoutData);
    });
    
    pythonProcess.on('error', (err) => {
      reject(new Error(`Failed to execute Python PDF parser: ${err.message}`));
    });
  });
}
