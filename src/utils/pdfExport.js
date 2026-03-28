import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { parseConfidenceScore, formatDate } from './parseResponse';

/**
 * Converts markdown-ish text to very basic HTML for PDF rendering.
 * This is intentionally lightweight – the legal output is mostly plain text
 * with bullet points and headers.
 */
function markdownToHtml(text) {
  if (!text) return '';
  return text
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Headers
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // Bullet points (•, -, *)
    .replace(/^[•\-\*]\s+(.+)$/gm, '<li>$1</li>')
    // Wrap consecutive <li> in <ul>
    .replace(/((?:<li>.+<\/li>\n?)+)/g, '<ul>$1</ul>')
    // Line breaks
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br/>')
    // Wrap in paragraph if not already wrapped
    .replace(/^(?!<[hup])(.+)$/gm, '<p>$1</p>');
}

/**
 * Generates and shares a professionally formatted PDF of the research results.
 *
 * @param {Object} params
 * @param {string} params.query           – Original research query
 * @param {string} params.result          – Full result text
 * @param {string} params.date            – ISO date string
 * @param {number|null} params.score      – Confidence score
 * @param {boolean} params.stricter       – Whether stricter mode was used
 */
export async function exportToPdf({ query, result, date, score, stricter }) {
  const formattedDate = formatDate(date);
  const scoreText = score !== null ? `${score}/10` : 'N/A';
  const modeText = stricter ? 'Stricter Verification Mode' : 'Standard Mode';
  const resultHtml = markdownToHtml(result);

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Tennessee Legal Research – ${formattedDate}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Georgia', 'Times New Roman', serif;
      font-size: 11pt;
      color: #1a1a1a;
      background: #ffffff;
      padding: 0;
    }

    .page {
      max-width: 750px;
      margin: 0 auto;
      padding: 40px 48px;
    }

    /* Header bar */
    .header {
      background-color: #1a2744;
      color: #ffffff;
      padding: 20px 48px 16px;
      margin-bottom: 0;
    }
    .header h1 {
      font-size: 16pt;
      font-weight: bold;
      letter-spacing: 0.5px;
      color: #c9a227;
      margin-bottom: 4px;
    }
    .header .subtitle {
      font-size: 9pt;
      color: #b0bcd0;
      letter-spacing: 0.3px;
    }

    /* Disclaimer banner */
    .disclaimer {
      background-color: #fff3cd;
      border-left: 4px solid #c9a227;
      padding: 10px 16px;
      font-size: 9pt;
      color: #5a4000;
      margin: 0 48px;
    }

    /* Meta block */
    .meta {
      background: #f4f4ef;
      border: 1px solid #d6d0c4;
      border-radius: 4px;
      padding: 14px 18px;
      margin: 20px 0 24px;
      font-size: 10pt;
    }
    .meta-row {
      display: flex;
      margin-bottom: 6px;
    }
    .meta-label {
      font-weight: bold;
      color: #1a2744;
      min-width: 140px;
    }
    .meta-value { color: #333333; }

    .confidence-badge {
      display: inline-block;
      background-color: ${score !== null && score >= 8 ? '#e8f5ec' : score !== null && score >= 5 ? '#fff3e0' : '#fdecea'};
      color: ${score !== null && score >= 8 ? '#1d7a3a' : score !== null && score >= 5 ? '#b85c00' : '#c0392b'};
      border: 1px solid ${score !== null && score >= 8 ? '#1d7a3a' : score !== null && score >= 5 ? '#b85c00' : '#c0392b'};
      padding: 2px 10px;
      border-radius: 12px;
      font-weight: bold;
      font-size: 10pt;
    }

    /* Query box */
    .query-box {
      background: #ffffff;
      border: 1px solid #d6d0c4;
      border-left: 4px solid #1a2744;
      border-radius: 4px;
      padding: 14px 18px;
      margin-bottom: 24px;
      font-size: 10.5pt;
      font-style: italic;
      color: #1a2744;
    }
    .query-box .label {
      font-weight: bold;
      font-style: normal;
      font-size: 9pt;
      color: #888888;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      margin-bottom: 6px;
    }

    /* Result content */
    .result-content {
      font-size: 10.5pt;
      line-height: 1.7;
      color: #1a1a1a;
    }
    .result-content h1 { font-size: 14pt; color: #1a2744; margin: 20px 0 8px; border-bottom: 2px solid #c9a227; padding-bottom: 4px; }
    .result-content h2 { font-size: 13pt; color: #1a2744; margin: 18px 0 6px; }
    .result-content h3 { font-size: 11pt; color: #2c3e6b; margin: 14px 0 4px; }
    .result-content p  { margin-bottom: 10px; }
    .result-content ul { padding-left: 22px; margin-bottom: 10px; }
    .result-content li { margin-bottom: 5px; }
    .result-content strong { color: #1a2744; }

    /* Footer */
    .footer {
      margin-top: 40px;
      padding-top: 16px;
      border-top: 1px solid #d6d0c4;
      font-size: 8.5pt;
      color: #888888;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>Tennessee Legal Grok Researcher</h1>
    <div class="subtitle">Powered by xAI Grok · For Licensed Tennessee Attorneys Only</div>
  </div>

  <div class="disclaimer">
    <strong>IMPORTANT:</strong> For use by licensed Tennessee attorneys only. Not a substitute for professional legal research or advice. Always independently verify in official databases.
  </div>

  <div class="page">
    <div class="meta">
      <div class="meta-row">
        <span class="meta-label">Research Date:</span>
        <span class="meta-value">${formattedDate}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Research Mode:</span>
        <span class="meta-value">${modeText}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Confidence Score:</span>
        <span class="meta-value">
          <span class="confidence-badge">${scoreText}</span>
        </span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Model:</span>
        <span class="meta-value">grok-4.20-multi-agent-0309 (xAI)</span>
      </div>
    </div>

    <div class="query-box">
      <div class="label">Research Query</div>
      ${query || 'N/A'}
    </div>

    <div class="result-content">
      ${resultHtml}
    </div>

    <div class="footer">
      Generated by Tennessee Legal Grok Researcher · ${formattedDate}<br/>
      This report was generated using AI-assisted legal research tools. It does not constitute legal advice.<br/>
      All citations should be independently verified against official primary sources before reliance.
    </div>
  </div>
</body>
</html>
  `;

  const { uri } = await Print.printToFileAsync({ html, base64: false });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Export Tennessee Legal Research',
      UTI: 'com.adobe.pdf',
    });
  } else {
    throw new Error('Sharing is not available on this device.');
  }
}
