import mammoth from 'mammoth';

/**
 * Parses a DOCX file and extracts its plain text content.
 * @param {string} filePath - Absolute path to the DOCX file.
 * @returns {Promise<string>} - Extracted text content.
 */
export async function parseDOCX(filePath) {
  try {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value || '';
  } catch (err) {
    throw new Error(`DOCX parsing failed. Details: ${err.message}`);
  }
}
