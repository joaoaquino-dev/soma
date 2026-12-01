import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_TEXT_LENGTH = 6000;
const MAX_FILE_BASE64_LENGTH = 6_000_000; // ~4.5 MB binário
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function buildPromptAndSchema(action, payload) {
  if (action === 'quick_add') {
    const today = typeof payload.today === 'string' ? payload.today : new Date().toISOString().slice(0, 10);
    const existingCards = Array.isArray(payload.existingCards)
      ? payload.existingCards.filter(c => typeof c === 'string' && c.trim()).slice(0, 20)
      : [];
    const cardsLine = existingCards.length
      ? `- cardName: se o usuário mencionar uma compra feita em algum destes cartões cadastrados [${existingCards.map(c => `"${c}"`).join(', ')}], devolva EXATAMENTE o nome correspondente dessa lista; caso contrário null.`
      : '- cardName: nome do cartão mencionado (ex.: "Nubank", "Neon") se for compra no cartão, ou null.';

    return {
      instruction: [
        'Você é o assistente financeiro do app Soma (Brasil, moeda BRL).',
        `Data de referência: ${today}.`,
        'Extraia UM lançamento financeiro a partir do texto e/ou comprovante enviado.',
        'Regras:',
        '- kind: "expense" para gasto/compra/conta/pix enviado; "income" para salário/pix recebido/reembolso.',
        '- name: descrição curta e clara em português (máx. 60 caracteres), ex.: "Amazon", "Mercado Assaí", "Farmácia", "Tênis Nike".',
        '- value: valor numérico em reais (se for compra parcelada, use o valor de UMA parcela mensal; se o texto disser "300 em 3x", value = 100; se disser "3x de 120", value = 120).',
        '- dueDay: dia do mês (1 a 31) mencionado ou da data do comprovante, ou null se não houver.',
        '- type (apenas para expense): "fixed" (aluguel, internet, luz, academia, assinatura), "variable" (mercado, gasolina, farmácia), "installment" (parcelado com Nx), "card" (fatura de cartão), "once" (gasto pontual).',
        '- installmentCurrent e installmentTotal: inteiros >= 1 se for parcelado (ex.: 1 e 3 para "3x"); caso contrário null.',
        cardsLine,
      ].join('\n'),
      schema: {
        type: 'OBJECT',
        properties: {
          kind: { type: 'STRING', enum: ['expense', 'income'] },
          name: { type: 'STRING' },
          value: { type: 'NUMBER' },
          dueDay: { type: 'INTEGER', nullable: true },
          type: { type: 'STRING', enum: ['fixed', 'variable', 'installment', 'card', 'once'] },
          installmentCurrent: { type: 'INTEGER', nullable: true },
          installmentTotal: { type: 'INTEGER', nullable: true },
          cardName: { type: 'STRING', nullable: true },
        },
        required: ['kind', 'name', 'value', 'type'],
      },
    };
  }

  if (action === 'card_statement') {
    return {
      instruction: [
        'Você é o leitor de faturas de cartão de crédito do app Soma (Brasil, moeda BRL).',
        'Analise a imagem, PDF ou texto da fatura e extraia:',
        '1. invoiceTotal: valor total da fatura em reais (ou null se não estiver visível).',
        '2. parcels: TODAS as compras parceladas encontradas (ex.: "02/06", "3/10", "Parcela 1 de 4").',
        'Regras para cada item de parcels:',
        '- name: nome limpo do estabelecimento/compra sem o sufixo "02/06" (máx. 80 caracteres).',
        '- value: valor da parcela neste mês em reais (número positivo).',
        '- current: número da parcela atual (inteiro >= 1).',
        '- total: número total de parcelas (inteiro >= current, máx. 600).',
        'Ignore estornos, pagamentos da fatura anterior e compras à vista (não parceladas) na lista parcels.',
      ].join('\n'),
      schema: {
        type: 'OBJECT',
        properties: {
          invoiceTotal: { type: 'NUMBER', nullable: true },
          parcels: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                value: { type: 'NUMBER' },
                current: { type: 'INTEGER' },
                total: { type: 'INTEGER' },
              },
              required: ['name', 'value', 'current', 'total'],
            },
          },
        },
        required: ['parcels'],
      },
    };
  }

  if (action === 'month_insights') {
    return {
      instruction: [
        'Você é o consultor financeiro pessoal do app Soma (Brasil, moeda BRL).',
        'Receberá um resumo JSON do orçamento mensal (e opcionalmente a previsão do próximo mês e das parcelas).',
        'Gere uma análise curta, direta e útil em português do Brasil:',
        '- headline: frase de 1 linha resumindo a saúde do mês (máx. 110 caracteres).',
        '- highlights: exatamente 3 pontos objetivos citando valores reais em R$ (ex.: peso dos gastos fixos/cartão, contas pendentes/atrasadas, ou mês de maior alívio de parcelas).',
        '- tip: 1 sugestão prática e realista para o mês (máx. 160 caracteres).',
        'Não invente valores que não estejam no JSON.',
      ].join('\n'),
      schema: {
        type: 'OBJECT',
        properties: {
          headline: { type: 'STRING' },
          highlights: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          tip: { type: 'STRING' },
        },
        required: ['headline', 'highlights', 'tip'],
      },
    };
  }

  return null;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse({ error: 'Autenticação necessária.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const geminiKey = Deno.env.get('GEMINI_API_KEY');
  const configuredModel = Deno.env.get('GEMINI_MODEL');
  const candidateModels = configuredModel
    ? [configuredModel]
    : ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-flash-latest'];

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Configuração do Supabase ausente na Edge Function.' }, 500);
  }
  if (!geminiKey) {
    return jsonResponse({ error: 'Chave GEMINI_API_KEY não configurada no Supabase.' }, 500);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401);
  }

  // Opcional: ALLOWED_EMAILS="a@x.com,b@y.com" restringe a IA a essas contas (protege a cota do Gemini).
  // Sem a variável, qualquer usuário logado continua podendo usar (comportamento anterior).
  const allowedEmails = (Deno.env.get('ALLOWED_EMAILS') || '')
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean);
  if (allowedEmails.length && !allowedEmails.includes((user.email || '').toLowerCase())) {
    return jsonResponse({ error: 'A IA ainda não está liberada para a sua conta. Peça ao João para liberar o seu acesso.', code: 'AI_NOT_ALLOWED' }, 403);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Corpo JSON inválido.' }, 400);
  }

  const action = body?.action;
  const spec = buildPromptAndSchema(action, body);
  if (!spec) {
    return jsonResponse({ error: 'Ação inválida.' }, 400);
  }

  const parts = [{ text: spec.instruction }];

  if (action === 'month_insights') {
    const serialized = JSON.stringify(body.summary ?? {});
    if (serialized.length > 15_000) {
      return jsonResponse({ error: 'Resumo financeiro grande demais.' }, 400);
    }
    parts.push({ text: `Dados do mês:\n${serialized}` });
  } else {
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const file = body.file;

    if (!text && !file) {
      return jsonResponse({ error: 'Envie um texto ou arquivo para analisar.' }, 400);
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return jsonResponse({ error: 'Texto muito longo.' }, 400);
    }
    if (text) {
      parts.push({ text: `Entrada do usuário:\n${text}` });
    }
    if (file) {
      if (!ALLOWED_MIME_TYPES.has(file.mimeType)) {
        return jsonResponse({ error: 'Formato de arquivo não suportado. Use imagem (JPG, PNG, WebP) ou PDF.' }, 400);
      }
      if (typeof file.data !== 'string' || file.data.length > MAX_FILE_BASE64_LENGTH) {
        return jsonResponse({ error: 'Arquivo muito grande (máx. 4 MB).' }, 400);
      }
      parts.push({
        inline_data: {
          mime_type: file.mimeType,
          data: file.data,
        },
      });
    }
  }

  const requestPayload = JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: action === 'month_insights' ? 0.3 : 0.1,
      responseMimeType: 'application/json',
      responseSchema: spec.schema,
    },
  });

  let geminiRes: Response | null = null;
  let lastErrText = '';
  for (const model of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiKey,
      },
      body: requestPayload,
    });
    if (res.ok) {
      geminiRes = res;
      break;
    }
    lastErrText = await res.text();
    if (res.status === 429) {
      return jsonResponse({ error: 'Limite gratuito da Gemini API atingido no momento. Tente novamente em instantes.' }, 429);
    }
    if (res.status !== 503 && res.status !== 404) {
      return jsonResponse({ error: 'Não foi possível consultar a Gemini API.', detail: lastErrText.slice(0, 300) }, 502);
    }
  }

  if (!geminiRes) {
    return jsonResponse({ error: 'Serviço da Gemini API temporariamente indisponível. Tente novamente em instantes.', detail: lastErrText.slice(0, 300) }, 503);
  }

  const geminiJson = await geminiRes.json();
  const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    return jsonResponse({ error: 'A IA não retornou uma resposta estruturada.' }, 502);
  }

  try {
    return jsonResponse({ data: JSON.parse(rawText) });
  } catch {
    return jsonResponse({ error: 'Resposta da IA fora do formato esperado.' }, 502);
  }
});
