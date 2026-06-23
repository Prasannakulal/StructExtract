import { pipeline, env } from '@xenova/transformers';

// Configure cache directory within the project
env.cacheDir = './models';

// Singleton pipeline instance — model is only loaded once per process lifetime
let _pipeline = null;

/**
 * Returns the shared Xenova feature-extraction pipeline, loading it on first call.
 * Subsequent calls return the cached pipeline immediately.
 * @returns {Promise<Function>} The loaded pipeline function.
 */
async function getPipeline() {
  if (!_pipeline) {
    console.log('[Embeddings] Loading all-MiniLM-L6-v2 model (first run will download ~90MB)...');
    _pipeline = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
    console.log('[Embeddings] Model loaded and ready.');
  }
  return _pipeline;
}

/**
 * Generates a 384-dimensional embedding vector for the given text string.
 * Applies mean pooling across all token positions and L2 normalizes the result.
 * Returns an empty array if the input text is empty or null.
 *
 * @param {string} text - Input text to embed.
 * @returns {Promise<number[]>} A 384-dim float array.
 */
export async function getEmbedding(text) {
  if (!text || text.trim().length === 0) {
    return [];
  }

  const pipe = await getPipeline();

  // Run the model. Output shape: [1, token_count, 384]
  const output = await pipe(text, {
    pooling: 'mean',
    normalize: true
  });

  // Convert tensor data to a plain JS array
  return Array.from(output.data);
}

/**
 * Warmup function to pre-load the model before the first real request.
 * Call this at server startup for zero-latency first use.
 * @returns {Promise<void>}
 */
export async function warmupEmbeddingModel() {
  await getPipeline();
}
