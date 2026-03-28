/**
 * Parses the structured final output from the Grok legal research response.
 */

/**
 * Extracts the numeric confidence score (1-10) from the response text.
 * Looks for patterns like:
 *   Confidence Score: 8/10
 *   Confidence Score: 8
 *   **Confidence Score:** 8/10
 */
export function parseConfidenceScore(responseText) {
  if (!responseText) return null;

  const patterns = [
    /confidence\s+score[:\s*]*(\d{1,2})(?:\s*\/\s*10)?/i,
    /\*\*confidence\s+score[:\s*]*\*\*\s*(\d{1,2})(?:\s*\/\s*10)?/i,
    /score[:\s]+(\d{1,2})\s*\/\s*10/i,
  ];

  for (const pattern of patterns) {
    const match = responseText.match(pattern);
    if (match) {
      const score = parseInt(match[1], 10);
      if (score >= 1 && score <= 10) return score;
    }
  }
  return null;
}

/**
 * Returns a label and color key for a confidence score.
 */
export function confidenceLabel(score) {
  if (score === null || score === undefined) return { label: 'N/A', tier: 'mid' };
  if (score >= 8) return { label: `${score}/10 – High`, tier: 'high' };
  if (score >= 5) return { label: `${score}/10 – Moderate`, tier: 'mid' };
  return { label: `${score}/10 – Low`, tier: 'low' };
}

/**
 * Attempts to split the response into sections based on the Step 5 structure.
 * Returns the full text if parsing fails (safe fallback).
 */
export function parseSections(responseText) {
  if (!responseText) return {};

  const sectionPatterns = {
    keyFindings: /(?:##?\s*)?(?:\*\*)?key\s+findings(?:\*\*)?[:\s]*/i,
    fullCitations: /(?:##?\s*)?(?:\*\*)?full\s+citations(?:\*\*)?[:\s]*/i,
    specificReferences: /(?:##?\s*)?(?:\*\*)?specific\s+references(?:\*\*)?[:\s]*/i,
    keyWordsTopics: /(?:##?\s*)?(?:\*\*)?summary\s+of\s+key\s+words(?:\*\*)?[:\s]*/i,
    confidenceScore: /(?:##?\s*)?(?:\*\*)?confidence\s+score(?:\*\*)?[:\s]*/i,
    auditNote: /(?:##?\s*)?(?:\*\*)?audit\s+note(?:\*\*)?[:\s]*/i,
  };

  // Find positions of each section header
  const positions = [];
  const sectionKeys = Object.keys(sectionPatterns);

  for (const key of sectionKeys) {
    const match = responseText.match(sectionPatterns[key]);
    if (match) {
      positions.push({ key, index: responseText.search(sectionPatterns[key]) });
    }
  }

  positions.sort((a, b) => a.index - b.index);

  const sections = { raw: responseText };
  for (let i = 0; i < positions.length; i++) {
    const start = positions[i].index;
    const end = i + 1 < positions.length ? positions[i + 1].index : responseText.length;
    sections[positions[i].key] = responseText.slice(start, end).trim();
  }

  return sections;
}

/**
 * Formats an ISO date string for display.
 */
export function formatDate(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (_) {
    return isoString;
  }
}

/**
 * Truncates a query string for list display.
 */
export function truncateQuery(query, maxLen = 80) {
  if (!query) return '';
  if (query.length <= maxLen) return query;
  return query.slice(0, maxLen - 3) + '…';
}
