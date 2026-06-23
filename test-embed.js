import path from 'path';
import { getEmbedding } from './src/utils/embeddings.js';
import { cosineSimilarity } from './src/utils/similarity.js';
import { scoreResume } from './src/utils/scorer.js';
import { parsePDF } from './src/utils/pdfParser.js';
import { extractSections } from './src/utils/sectionExtractor.js';

const args = process.argv.slice(2);
const mode = args[0] || '--help';

async function testVector() {
  console.log('\n=== TEST: Vector Generation ===');
  const text = 'React developer with 5 years of experience building web applications';
  console.log(`Input: "${text}"`);
  console.time('Embedding time');
  const vec = await getEmbedding(text);
  console.timeEnd('Embedding time');
  console.log(`Vector dimensions: ${vec.length}`);
  console.log(`First 5 values: [${vec.slice(0, 5).map(v => v.toFixed(6)).join(', ')}]`);
  console.log(vec.length === 384 ? '✅ PASS: 384-dim vector confirmed' : '❌ FAIL: unexpected dimension');
}

async function testSemantic() {
  console.log('\n=== TEST: Semantic Similarity ===');

  const pairs = [
    {
      a: 'React developer with 5 years experience',
      b: 'Frontend engineer, 5 yrs React',
      expectAbove: 55,
      label: 'Similar (should be > 55 on [0,100] cosine scale)'
    },
    {
      a: 'React developer',
      b: 'Java backend engineer',
      expectBelow: 50,
      label: 'Different (should be < 50)'
    },
    {
      a: 'Machine learning engineer with Python and TensorFlow',
      b: 'AI researcher specialising in deep learning and neural networks',
      expectAbove: 40,
      label: 'Related AI/ML terms (should be > 40)'
    }
  ];

  for (const { a, b, expectAbove, expectBelow, label } of pairs) {
    const [vecA, vecB] = await Promise.all([getEmbedding(a), getEmbedding(b)]);
    const score = cosineSimilarity(vecA, vecB);
    const passed =
      (expectAbove !== undefined && score > expectAbove) ||
      (expectBelow !== undefined && score < expectBelow);
    console.log(`\n${label}`);
    console.log(`  A: "${a}"`);
    console.log(`  B: "${b}"`);
    console.log(`  Score: ${score}/100  ${passed ? '✅ PASS' : '❌ FAIL'}`);
  }
}

async function testScore() {
  console.log('\n=== TEST: Section-Weighted Scorer ===');

  // Sample JD sections (simulates extractSections output for a job description)
  const jdSections = {
    summary: 'We are looking for a senior Node.js backend engineer to build scalable APIs.',
    skills: ['Node.js', 'Express', 'PostgreSQL', 'Docker', 'REST APIs', 'AWS'],
    experience: ['5+ years of professional backend development experience', 'Experience designing microservices'],
    projects: ['Open source contributions or personal projects with Node.js'],
    education: ['Bachelor degree in Computer Science or related field']
  };

  // Score test_digital.pdf against the JD
  try {
    console.log('\nParsing test_digital.pdf...');
    const resumeText = await parsePDF(path.resolve('./test_digital.pdf'));
    const resumeSections = extractSections(resumeText);
    console.log('Scoring resume against JD...');
    console.time('Score time');
    const result = await scoreResume(resumeSections, jdSections);
    console.timeEnd('Score time');
    console.log('\nSection Scores:');
    for (const [section, score] of Object.entries(result.sectionScores)) {
      if (score !== null) {
        const weight = (result.activeWeights[section] * 100).toFixed(0);
        console.log(`  ${section.padEnd(12)} ${String(score).padStart(3)}/100  (weight: ${weight}%)`);
      } else {
        console.log(`  ${section.padEnd(12)}  --/100  (skipped — section missing)`);
      }
    }
    console.log(`\n  Total Score: ${result.totalScore}/100`);
    console.log(result.totalScore > 0 ? '✅ PASS: Scorer returned a valid score' : '❌ FAIL: Score is 0');

    // Test dynamic weight redistribution: score with a section deliberately removed
    console.log('\n--- Testing dynamic weight redistribution (no projects section) ---');
    const resumeNoprojects = { ...resumeSections, projects: null };
    const resultNoProjects = await scoreResume(resumeNoprojects, jdSections);
    const weightsSum = Object.values(resultNoProjects.activeWeights).reduce((s, w) => s + w, 0);
    console.log(`  Active weights sum: ${weightsSum.toFixed(4)} ${Math.abs(weightsSum - 1) < 0.001 ? '✅ (sums to 1)' : '❌ (does not sum to 1)'}`);
    console.log(`  Total Score (redistributed): ${resultNoProjects.totalScore}/100`);
  } catch (err) {
    console.error('Error during score test:', err.message);
  }
}

async function main() {
  if (mode === '--help' || (!mode)) {
    console.log('Usage: node test-embed.js [flag]');
    console.log('  --test-vector    Test 384-dim vector generation');
    console.log('  --test-semantic  Test cosine similarity on sentence pairs');
    console.log('  --test-score     Test end-to-end section-weighted scorer');
    console.log('  --all            Run all tests');
    return;
  }

  const runAll = mode === '--all';

  if (runAll || mode === '--test-vector')   await testVector();
  if (runAll || mode === '--test-semantic') await testSemantic();
  if (runAll || mode === '--test-score')    await testScore();

  console.log('\nDone.');
  process.exit(0);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
