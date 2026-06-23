/**
 * Computes the cosine similarity between two vectors.
 *
 * Cosine similarity = (A · B) / (|A| * |B|)
 *
 * - Returns a value in the range [0, 100] (normalised from [-1, 1]).
 * - Returns 0 if either vector is empty or has zero magnitude.
 *
 * @param {number[]} vecA - First vector (e.g., a 384-dim embedding).
 * @param {number[]} vecB - Second vector (e.g., a 384-dim embedding).
 * @returns {number} Similarity score from 0 to 100.
 */
export function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length === 0 || vecB.length === 0) {
    return 0;
  }
  if (vecA.length !== vecB.length) {
    throw new Error(
      `Vector dimension mismatch: vecA has ${vecA.length} dims, vecB has ${vecB.length} dims.`
    );
  }

  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    magnitudeA += vecA[i] * vecA[i];
    magnitudeB += vecB[i] * vecB[i];
  }

  magnitudeA = Math.sqrt(magnitudeA);
  magnitudeB = Math.sqrt(magnitudeB);

  // Guard against zero-magnitude vectors
  if (magnitudeA === 0 || magnitudeB === 0) {
    return 0;
  }

  // Raw cosine similarity in range [-1, 1]
  const cosine = dotProduct / (magnitudeA * magnitudeB);

  // For NLP embeddings (L2-normalised), cosine sits in roughly [0, 1] for real text.
  // Clamp negatives to 0 (unrelated text), then scale to [0, 100].
  const clamped = Math.max(0, Math.min(1, cosine));
  return Math.round(clamped * 100);
}
