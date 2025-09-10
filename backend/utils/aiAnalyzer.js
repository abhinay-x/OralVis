import fs from 'fs';
import path from 'path';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Model to use for image understanding
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

function readImageAsBase64(filePath) {
  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const mime = ext === 'jpg' ? 'image/jpeg' : ext === 'jpeg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'application/octet-stream';
  return { data: buffer.toString('base64'), mimeType: mime };
}

export async function analyzeImage({ imagePath, patientName, patientEmail, patientId }) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not set');
  }

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: MODEL_NAME });

  const { data, mimeType } = readImageAsBase64(imagePath);

  const prompt = `You are a dental imaging assistant. Analyze the provided intraoral or dental image and return:
  1) concise findings (string, <= 500 chars),
  2) actionable recommendations (string, <= 500 chars),
  3) urgency level from one of: low, medium, high, urgent,
  4) a structured annotation object highlighting notable regions (JSON with keys like lesions, caries, calculus, gingivitis, etc., each an array of objects with description and optional bounding boxes if visible).

  Patient context (may help with tone but do not include PII in output):
  - Name: ${patientName || 'N/A'}
  - Email: ${patientEmail || 'N/A'}
  - Patient ID: ${patientId || 'N/A'}

  Respond in pure JSON only with keys: findings, recommendations, urgency, annotationData.`;

  const result = await model.generateContent([
    { text: prompt },
    { inlineData: { data, mimeType } }
  ]);

  const text = result.response.text();

  // Try to parse JSON safely
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    // Attempt to extract JSON substring if model included markup
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      parsed = JSON.parse(match[0]);
    } else {
      throw new Error('AI response was not valid JSON');
    }
  }

  // Normalize output
  const findings = typeof parsed.findings === 'string' ? parsed.findings : '';
  const recommendations = typeof parsed.recommendations === 'string' ? parsed.recommendations : '';
  const urgency = ['low', 'medium', 'high', 'urgent'].includes((parsed.urgency || '').toLowerCase())
    ? parsed.urgency.toLowerCase() : 'medium';
  const annotationData = parsed.annotationData && typeof parsed.annotationData === 'object' ? parsed.annotationData : null;

  return { findings, recommendations, urgency, annotationData };
}
