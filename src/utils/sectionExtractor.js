const SECTION_PATTERNS = {
  summary: /^(?:professional\s+)?summary|about\s+me|profile|objective|executive\s+summary|background$/i,
  skills: /^(?:technical\s+)?skills|technologies|core\s+competencies|skills\s+&\s+expertise|expertise|technical\s+expertise|key\s+skills$/i,
  experience: /^(?:work\s+|professional\s+|employment\s+|career\s+)?experience|employment\s+history|work\s+history|career\s+history|experience\s+history$/i,
  projects: /^(?:personal\s+|academic\s+|key\s+|technical\s+)?projects|project\s+experience|key\s+projects$/i,
  education: /^education|academic\s+background|academic\s+history|qualifications|certifications$/i
};

/**
 * Normalizes common bullet artifacts and spacing issues in raw text.
 * @param {string} text - Raw input text.
 * @returns {string} - Cleaned text with normalized bullet markers.
 */
export function normalizeText(text) {
  if (!text) return '';
  
  return text
    // Replace common bullet characters with a newline + standard dash to ensure separate lines
    .replace(/[\u2022\u00b7\u25aa\u25fe\u2013\u2014\uf0b7]/g, '\n- ')
    // Recover broken/corrupted bullets like question marks or replacement characters at start of lines followed by space
    .replace(/^(\s*)[\?\uFFFD]\s+/gm, '\n- ')
    // Normalize lines starting with an asterisk to a dash list item
    .replace(/^\s*\*\s+/gm, '\n- ')
    // Ensure list items starting with - have a space after the dash
    .replace(/^(\s*)-\s*/gm, '$1- ')
    // Normalize newlines
    .replace(/\r\n/g, '\n');
}

/**
 * Parses header string to extract specific contact fields.
 * @param {string} headerText - Raw text from the top of the resume.
 * @returns {object} - Extracted contact fields (email, phone, links, rawText).
 */
export function parseHeader(headerText) {
  if (!headerText) {
    return {
      email: null,
      phone: null,
      links: [],
      rawText: ''
    };
  }

  // Regex patterns
  const emailRegex = /[\w\.-]+@[\w\.-]+\.\w+/g;
  const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|\b\d{10}\b/g;
  
  // Captures domains containing github.com or linkedin.com/in/, even without protocol prefix
  const linkRegex = /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in\/[^\s,|\]\)]+|github\.com\/[^\s,|\]\)]+)/gi;

  const emails = headerText.match(emailRegex) || [];
  const phones = headerText.match(phoneRegex) || [];
  const matchedLinks = headerText.match(linkRegex) || [];

  const contactLinks = matchedLinks.map(link => {
    let url = link.trim();
    // Normalize links to have https:// protocol
    if (!/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
    }
    // Remove trailing punctuation like commas, dots, brackets, parentheses
    return url.replace(/[.,\);:\]\>]+$/, '');
  });

  return {
    email: emails[0] || null,
    phone: phones[0] || null,
    links: [...new Set(contactLinks)], // Deduplicated links
    rawText: headerText.trim()
  };
}

/**
 * Helper to split a section text block into an array of trimmed, non-empty lines,
 * combining lines that belong together (handling date ranges and visual sentence wrapping).
 * @param {string|null} sectionText - Raw section text.
 * @returns {string[]|null} - Array of section items or null.
 */
function sectionTextToArray(sectionText) {
  if (sectionText === null) return null;
  
  const lines = sectionText.split('\n').map(line => line.trim()).filter(line => line.length > 0);
  const items = [];
  
  for (const line of lines) {
    if (items.length === 0) {
      items.push(line);
      continue;
    }
    
    const prevItem = items[items.length - 1];
    let isContinuation = false;
    
    // Rule 1: Starts with a lowercase letter
    if (/^[a-z]/.test(line)) {
      isContinuation = true;
    }
    // Rule 2: Date range continuation (e.g. starts with "- Present" or "- 2023")
    else if (/^[-\s]*(?:Present|\d{4})\b/i.test(line) && prevItem.length < 50) {
      isContinuation = true;
    }
    // Rule 3: Starts with common continuation words or custom technical words from logs
    else if (/^(?:and|or|but|for|to|with|on|in|at|of|by|through|model|worker|guards|idempotency|DLQ)\b/i.test(line)) {
      isContinuation = true;
    }
    // Rule 4: If previous item did not end with sentence-ending punctuation and the line does not look like a header
    else if (!/[.!?]$/.test(prevItem) && !line.startsWith('-')) {
      const looksLikeHeader = /\b(at|contract|intern|freelance)\b/i.test(line) || /\d{4}/.test(line);
      if (!looksLikeHeader) {
        isContinuation = true;
      }
    }
    
    // EXCLUSION 1: A list item marker (- ) never continues the previous block unless it is a date range
    const isDateRange = /^[-\s]*(?:Present|\d{4}|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i.test(line);
    if (line.startsWith('- ') && !isDateRange) {
      isContinuation = false;
    }
    
    // EXCLUSION 2: If a line starts with a new category label (e.g. "Languages & Frameworks:"), it starts a new item
    const isCategoryLabel = /^[A-Z][A-Za-z\s&/]{2,30}:/.test(line);
    if (isCategoryLabel) {
      isContinuation = false;
    }
    
    // EXCLUSION 3: If a line starts with a capital letter and is short (likely a job title, date, or company name header)
    const isHeaderLine = /^[A-Z]/.test(line) && (line.length < 60 || /\b(at|contract|intern|freelance)\b/i.test(line) || /\d{4}/.test(line));
    if (isHeaderLine) {
      isContinuation = false;
    }
    
    if (isContinuation) {
      if (line.startsWith('-')) {
        const cleanedLine = line.replace(/^-\s*/, '').trim();
        items[items.length - 1] = `${prevItem} - ${cleanedLine}`;
      } else {
        items[items.length - 1] = `${prevItem} ${line}`;
      }
    } else {
      items.push(line);
    }
  }
  
  return items;
}

/**
 * Splits raw resume text into key sections based on standard headings using a state machine.
 * @param {string} rawText - Raw extracted text.
 * @returns {object} - Object containing section text and parsed header.
 */
export function extractSections(rawText) {
  if (!rawText) {
    return {
      header: { email: null, phone: null, links: [], rawText: '' },
      summary: '',
      skills: null,
      experience: null,
      projects: null,
      education: null,
      rawText: ''
    };
  }

  // Stage 1: Text Normalization
  const normalizedText = normalizeText(rawText);
  const lines = normalizedText.split('\n');
  
  // State variables for State Machine
  let currentSection = null; // null represents the document header
  let headerText = '';
  
  const sections = {
    summary: null,
    skills: null,
    experience: null,
    projects: null,
    education: null
  };

  // We keep summary defaulting to empty string per requirements
  sections.summary = '';
  
  // Stage 2: State Machine parsing loop
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (currentSection === null) {
        if (headerText) headerText += '\n';
      } else if (sections[currentSection] !== null) {
        sections[currentSection] += '\n';
      }
      continue;
    }
    
    // Check for section boundary header
    let headerMatched = false;
    if (trimmed.length < 40) {
      // Strip trailing punctuation like colons, hyphens or bullets
      const cleanHeader = trimmed.replace(/[:\-\•\s]+$/, '').trim();
      
      for (const [sectionKey, regex] of Object.entries(SECTION_PATTERNS)) {
        if (regex.test(cleanHeader)) {
          currentSection = sectionKey;
          headerMatched = true;
          // Initialize section text buffer to empty string on first match
          if (sections[currentSection] === null) {
            sections[currentSection] = '';
          }
          break;
        }
      }
    }
    
    if (!headerMatched) {
      if (currentSection === null) {
        headerText += (headerText ? '\n' : '') + line;
      } else {
        sections[currentSection] += (sections[currentSection] ? '\n' : '') + line;
      }
    }
  }
  
  // Stage 3: Trim section results, map to arrays of strings, and parse the header
  const parsedHeader = parseHeader(headerText);

  return {
    header: parsedHeader,
    summary: sections.summary ? sections.summary.trim() : '',
    skills: sectionTextToArray(sections.skills),
    experience: sectionTextToArray(sections.experience),
    projects: sectionTextToArray(sections.projects),
    education: sectionTextToArray(sections.education),
    rawText: normalizedText.trim()
  };
}
