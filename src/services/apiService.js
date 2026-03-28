import { XAI_BASE_URL, XAI_MODEL, SYSTEM_PROMPT, STRICTER_ADDENDUM } from '../constants/prompt';

/**
 * Calls the xAI Grok API with full streaming support.
 * Internally accumulates the stream; calls onChunk with running text so the
 * caller can update a progress state if desired, but the final return value is
 * the complete response string.
 *
 * @param {string} query           – The attorney's research query
 * @param {string} apiKey          – xAI Bearer API key (never logged or stored in plain text)
 * @param {boolean} stricter       – Whether to append the strict-verification addendum
 * @param {function} onChunk       – Optional: called with accumulated text as each chunk arrives
 * @param {AbortSignal} signal     – Optional: AbortController signal for cancellation
 * @returns {Promise<string>}      – The complete final output text
 */
export async function runLegalResearch(query, apiKey, stricter = false, onChunk = null, signal = null) {
  if (!apiKey || apiKey.trim() === '') {
    throw new Error('API_KEY_MISSING');
  }
  if (!query || query.trim() === '') {
    throw new Error('QUERY_EMPTY');
  }

  // Build the verbatim system prompt with query substituted in
  const systemContent =
    SYSTEM_PROMPT.replace('[INSERT USER QUERY HERE]', query.trim()) +
    (stricter ? STRICTER_ADDENDUM : '');

  const requestBody = {
    model: XAI_MODEL,
    messages: [
      { role: 'system', content: systemContent },
      { role: 'user', content: query.trim() },
    ],
    // Enable built-in xAI tools for live web research
    tools: [
      { type: 'web_search' },
      { type: 'browse_page' },
    ],
    stream: true,
    // Allow generous tokens for long multi-step legal analysis
    max_tokens: 16000,
    temperature: 0,  // Zero temperature – deterministic, no creative leaps
  };

  let response;
  try {
    response = await fetch(`${XAI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify(requestBody),
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error(`NETWORK_ERROR: ${err.message}`);
  }

  if (!response.ok) {
    let errBody = '';
    try {
      errBody = await response.text();
    } catch (_) {}
    if (response.status === 401) throw new Error('AUTH_ERROR: Invalid or missing API key.');
    if (response.status === 429) throw new Error('RATE_LIMIT: Rate limit reached. Please wait and try again.');
    if (response.status === 400) throw new Error(`BAD_REQUEST: ${errBody}`);
    throw new Error(`API_ERROR_${response.status}: ${errBody}`);
  }

  // ── Stream parsing ────────────────────────────────────────────────────────
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let fullContent = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    // Keep the last (potentially incomplete) line in the buffer
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;

      const data = trimmed.slice(6);
      if (data === '[DONE]') continue;

      try {
        const parsed = JSON.parse(data);

        // Standard content delta
        const delta = parsed?.choices?.[0]?.delta?.content;
        if (delta) {
          fullContent += delta;
          onChunk?.(fullContent);
        }

        // Handle finish reason
        const finishReason = parsed?.choices?.[0]?.finish_reason;
        if (finishReason === 'stop') break;
      } catch (_) {
        // Skip malformed SSE lines
      }
    }
  }

  // Flush remaining buffer
  if (buffer.trim().startsWith('data: ')) {
    const data = buffer.trim().slice(6);
    if (data !== '[DONE]') {
      try {
        const parsed = JSON.parse(data);
        const delta = parsed?.choices?.[0]?.delta?.content;
        if (delta) fullContent += delta;
      } catch (_) {}
    }
  }

  if (!fullContent.trim()) {
    throw new Error('EMPTY_RESPONSE: The API returned an empty response. Check the model name and tool availability.');
  }

  return fullContent;
}

/**
 * Lightweight API key validation – sends a minimal non-research request
 * to confirm the key authenticates successfully.
 */
export async function validateApiKey(apiKey) {
  if (!apiKey || apiKey.trim() === '') return false;

  try {
    const response = await fetch(`${XAI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: XAI_MODEL,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 1,
        stream: false,
      }),
    });
    // 200 or 400 (bad request for other reasons) both mean the key is valid
    return response.status === 200 || response.status === 400;
  } catch (_) {
    return false;
  }
}
