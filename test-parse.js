import path from 'path';
import fs from 'fs';
import { parsePDF } from './src/utils/pdfParser.js';
import { parseDOCX } from './src/utils/docxParser.js';
import { extractSections } from './src/utils/sectionExtractor.js';

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('Usage: node test-parse.js <file_path>');
    process.exit(1);
  }

  const filePath = path.resolve(args[0]);
  if (!fs.existsSync(filePath)) {
    console.error(`Error: File does not exist at ${filePath}`);
    process.exit(1);
  }

  const ext = path.extname(filePath).toLowerCase();
  console.log(`Starting parsing for file: ${filePath}`);
  console.time('Parsing Time');

  try {
    let text = '';
    if (ext === '.pdf') {
      text = await parsePDF(filePath);
    } else if (ext === '.docx') {
      text = await parseDOCX(filePath);
    } else {
      console.error('Error: Unsupported file format. Please provide a .pdf or .docx file.');
      process.exit(1);
    }

    console.timeEnd('Parsing Time');
    console.log('\n--- EXTRACTED RAW TEXT PREVIEW (First 500 chars) ---');
    console.log(text.substring(0, 500) + (text.length > 500 ? '...' : ''));
    console.log('--------------------------------------------------');

    console.log('\n--- SECTION EXTRACTION ---');
    const sections = extractSections(text);
    console.log(`Header email: ${sections.header.email}`);
    console.log(`Header phone: ${sections.header.phone}`);
    console.log(`Header links: ${sections.header.links.join(', ')}`);
    console.log(`Summary length: ${sections.summary ? sections.summary.length : 0} chars`);
    console.log(`Skills items: ${sections.skills ? sections.skills.length : 0}`);
    console.log(`Experience items: ${sections.experience ? sections.experience.length : 0}`);
    console.log(`Projects items: ${sections.projects ? sections.projects.length : 0}`);
    console.log(`Education items: ${sections.education ? sections.education.length : 0}`);
    
    if (sections.summary) {
      console.log('\n[Summary Section Preview]:');
      console.log(sections.summary.substring(0, 200) + (sections.summary.length > 200 ? '...' : ''));
    }
    if (sections.skills && sections.skills.length > 0) {
      console.log('\n[Skills Section Preview]:');
      const textVal = sections.skills.join('\n');
      console.log(textVal.substring(0, 200) + (textVal.length > 200 ? '...' : ''));
    }
    if (sections.experience && sections.experience.length > 0) {
      console.log('\n[Experience Section Preview]:');
      const textVal = sections.experience.join('\n');
      console.log(textVal.substring(0, 200) + (textVal.length > 200 ? '...' : ''));
    }
    if (sections.projects && sections.projects.length > 0) {
      console.log('\n[Projects Section Preview]:');
      const textVal = sections.projects.join('\n');
      console.log(textVal.substring(0, 200) + (textVal.length > 200 ? '...' : ''));
    }
    if (sections.education && sections.education.length > 0) {
      console.log('\n[Education Section Preview]:');
      const textVal = sections.education.join('\n');
      console.log(textVal.substring(0, 200) + (textVal.length > 200 ? '...' : ''));
    }
    
  } catch (error) {
    console.timeEnd('Parsing Time');
    console.error(`\nParsing failed with error:\n${error.message}`);
    process.exit(1);
  }
}

main();
