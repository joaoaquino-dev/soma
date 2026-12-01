import { supabase } from './supabase';
import {
  buildMonthSummaryPayload,
  sanitizeCardStatement,
  sanitizeMonthInsights,
  sanitizeQuickAdd,
} from '../utils/gemini';

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

async function fileToPayload(file) {
  if (!file) return null;
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Formato não suportado. Envie JPG, PNG, WebP ou PDF.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Arquivo muito grande. Envie até 4 MB.');
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });

  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return { mimeType: file.type, data: base64 };
}

async function invokeGemini(body) {
  const { data, error } = await supabase.functions.invoke('gemini-assistant', { body });

  if (error) {
    let message = '';
    try {
      const ctx = await error.context?.json?.();
      if (ctx?.error) message = ctx.error;
    } catch {}
    if (error.context?.status === 403) {
      throw new Error(message || 'A IA ainda não está liberada para a sua conta. Peça ao João para liberar o seu acesso.');
    }

    if (message) throw new Error(message);
    if (error.message?.includes('Failed to send a request') || error.message?.includes('404')) {
      throw new Error('Função de IA ainda não publicada no Supabase (gemini-assistant).');
    }
    throw new Error(error.message || 'Erro ao consultar o assistente Gemini.');
  }

  if (data?.error) {
    throw new Error(data.error);
  }
  return data?.data;
}

export async function parseQuickAddWithAI({ text = '', file = null, cards = [] }) {
  const cleanText = text.trim();
  const filePayload = await fileToPayload(file);
  if (!cleanText && !filePayload) {
    throw new Error('Digite uma descrição ou anexe um comprovante.');
  }

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const existingCards = cards.map(c => c.name).filter(Boolean);
  const raw = await invokeGemini({
    action: 'quick_add',
    text: cleanText,
    file: filePayload,
    today,
    existingCards,
  });
  return sanitizeQuickAdd(raw, cards);
}

export async function parseCardStatementWithAI({ text = '', file = null }) {
  const cleanText = text.trim();
  const filePayload = await fileToPayload(file);
  if (!cleanText && !filePayload) {
    throw new Error('Cole o texto da fatura ou anexe uma imagem/PDF.');
  }

  const raw = await invokeGemini({
    action: 'card_statement',
    text: cleanText,
    file: filePayload,
  });
  return sanitizeCardStatement(raw);
}

export async function getMonthInsightsWithAI({ month, data, nextMonth = null, nextDraft = null }) {
  const summary = buildMonthSummaryPayload({ month, data, nextMonth, nextDraft });
  const raw = await invokeGemini({
    action: 'month_insights',
    summary,
  });
  return sanitizeMonthInsights(raw);
}
