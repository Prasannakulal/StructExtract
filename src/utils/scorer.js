import { getEmbedding } from './embeddings.js';
import { cosineSimilarity } from './similarity.js';

/**
 * Default section weights for resume-to-JD scoring.
 * Must sum to 1.0.
 */
const DEFAULT_WEIGHTS = {
  skills: 0.35,
  experience: 0.30,
  projects: 0.15,
  education: 0.10,
  summary: 0.10
};

/**
 * Converts a sections object (from extractSections) to a flat text string
 * suitable for embedding — handles both string and string[] section values.
 * @param {string|string[]|null} sectionValue
 * @returns {string}
 */
function sectionToText(sectionValue) {
  if (!sectionValue) return '';
  if (Array.isArray(sectionValue)) return sectionValue.join(' ');
  return sectionValue;
}

/**
 * Embeds each section of a parsed document (resume or JD).
 * Sections with no text produce an empty vector [].
 *
 * @param {object} sections - Output of extractSections().
 * @returns {Promise<object>} Map of section name -> embedding vector.
 */
export async function embedSections(sections) {
  const keys = Object.keys(DEFAULT_WEIGHTS);
  const embeddings = {};

  await Promise.all(
    keys.map(async (key) => {
      const text = sectionToText(sections[key]);
      embeddings[key] = await getEmbedding(text);
    })
  );

  return embeddings;
}

/**
 * Computes a weighted similarity score between a resume and a JD.
 *
 * Scores each section separately, then combines with section weights.
 * If a section is missing from EITHER the resume or JD, its weight is
 * redistributed proportionally across the remaining active sections so that
 * candidates are not penalised for layout differences.
 *
 * @param {object} resumeSections - Sections from extractSections() for a resume.
 * @param {object} jdSections     - Sections from extractSections() for a JD.
 * @returns {Promise<object>} Score result: { totalScore, sectionScores, activeWeights }
 */
export async function scoreResume(resumeSections, jdSections) {
  // Embed both documents' sections in parallel
  const [resumeEmbeddings, jdEmbeddings] = await Promise.all([
    embedSections(resumeSections),
    embedSections(jdSections)
  ]);

  const sectionScores = {};
  const activeWeights = {};

  // Determine which sections are active (have content on both sides)
  for (const key of Object.keys(DEFAULT_WEIGHTS)) {
    const hasResume = resumeEmbeddings[key] && resumeEmbeddings[key].length > 0;
    const hasJD     = jdEmbeddings[key]     && jdEmbeddings[key].length     > 0;

    if (hasResume && hasJD) {
      sectionScores[key] = cosineSimilarity(resumeEmbeddings[key], jdEmbeddings[key]);
      activeWeights[key] = DEFAULT_WEIGHTS[key];
    } else {
      sectionScores[key] = null; // Section inactive
    }
  }

  // Dynamic weight redistribution
  const totalActiveWeight = Object.values(activeWeights).reduce((sum, w) => sum + w, 0);

  if (totalActiveWeight === 0) {
    // No active sections — cannot score
    return { totalScore: 0, sectionScores, activeWeights: {}, rawWeights: DEFAULT_WEIGHTS };
  }

  // Normalise weights so they sum to 1 across only active sections
  const normalisedWeights = {};
  for (const key of Object.keys(activeWeights)) {
    normalisedWeights[key] = activeWeights[key] / totalActiveWeight;
  }

  // Calculate the final weighted sum
  let totalScore = 0;
  for (const key of Object.keys(normalisedWeights)) {
    totalScore += sectionScores[key] * normalisedWeights[key];
  }

  return {
    totalScore: Math.round(totalScore),
    sectionScores,
    activeWeights: normalisedWeights,
    rawWeights: DEFAULT_WEIGHTS
  };
}
