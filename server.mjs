import http from 'node:http';
import { generateDemo } from './demo.mjs';

const port = Number(process.env.PORT || 3000);
const allowedOrigin = process.env.ALLOWED_ORIGIN || 'https://ustazera-43tf.onrender.com';
const apiUrl = process.env.AI_API_URL;
const provider = (process.env.AI_PROVIDER || 'openai').toLowerCase();
const apiKey = process.env.ANTHROPIC_API_KEY || process.env.AI_API_KEY;
const model = process.env.AI_MODEL;
const usage = new Map();
const dailyLimit = Math.min(1000, Math.max(1, Number(process.env.DAILY_AI_LIMIT) || 40));
let dailyUsage = { day: '', count: 0 };
const configured = Boolean(apiKey && model && (provider === 'anthropic' || apiUrl));

function demoAnswer(prompt) {
  const ru = /Тіл: орысша|на русском/.test(prompt);
  const topic = (prompt.match(/Тақырып: ([^.\n]+)/) || [,'CSS Grid'])[1].trim().slice(0, 100);
  const mark = ru ? 'ДЕМОНСТРАЦИОННЫЙ ПРИМЕР' : 'ДЕМОНСТРАЦИЯЛЫҚ ҮЛГІ';
  if (prompt.includes('біртұтас оқу пакетін')) {
    const sections = ru ? [
      `План урока: цель — применить ${topic}. Вступление 10 минут, объяснение 20 минут, практика 45 минут, проверка 10 минут, рефлексия 5 минут.`,
      `Презентация: 1. Тема и цель. 2. Основные понятия. 3. Пример. 4. Разбор ошибки. 5. Практика. 6. Итоги.`,
      `Уровень A: повторить пример. Уровень B: изменить его под новое условие. Уровень C: предложить собственное решение.`,
      `Тест: 1. Какова главная цель темы ${topic}? A) Применение B) Удаление C) Пропуск D) Повторение. Ключ: A. Остальные вопросы преподаватель адаптирует к предмету.`,
      `Рубрика: понимание 25, применение 40, обоснование 25, оформление 10. Итого 100 баллов.`,
      `Сцены: постановка задачи; пошаговое объяснение; практический пример; итог и вопрос студентам.`,
      `Рефлексия: Что получилось? Где возникла трудность? Что вы попробуете иначе?`,
      `Домашняя работа: обязательная — закончить практику; творческая — подготовить собственный пример.`
    ] : [
      `Сабақ жоспары: мақсат — ${topic} тақырыбын қолдану. Кіріспе 10 минут, түсіндіру 20 минут, практика 45 минут, тексеру 10 минут, рефлексия 5 минут.`,
      `Презентация: 1. Тақырып пен мақсат. 2. Негізгі ұғымдар. 3. Мысал. 4. Қатені талдау. 5. Практика. 6. Қорытынды.`,
      `A деңгейі: үлгіні қайталау. B деңгейі: жаңа шартқа бейімдеу. C деңгейі: өз шешімін ұсыну.`,
      `Тест: 1. ${topic} тақырыбының негізгі мақсаты қандай? A) Қолдану B) Жою C) Өткізу D) Қайталау. Кілт: A. Қалған сұрақтарды оқытушы пәнге бейімдейді.`,
      `Рубрика: түсіну 25, қолдану 40, негіздеу 25, рәсімдеу 10. Барлығы 100 балл.`,
      `Көріністер: мәселені қою; қадамдап түсіндіру; практикалық мысал; қорытынды және сұрақ.`,
      `Рефлексия: Не сәтті болды? Қандай қиындық кездесті? Келесіде нені өзгертер едіңіз?`,
      `Үй тапсырмасы: міндетті — практиканы аяқтау; шығармашылық — өз мысалын дайындау.`
    ];
    return sections.map((s, i) => `[${i + 1}] ${mark}. ${s}`).join('\n\n');
  }
  if (prompt.includes('тест сұрағын')) return ru
    ? `${mark}. Тест по теме «${topic}»:\n1. Что следует сделать сначала? A) Определить цель B) Сдать работу C) Пропустить проверку D) Удалить результат.\n2. Как проверить результат? A) Наугад B) По критериям C) Не проверять D) Спросить соседа.\n\nКЛЮЧ ДЛЯ ПРЕПОДАВАТЕЛЯ: 1 — A, 2 — B. Это шаблон для показа, проверьте предметное содержание.`
    : `${mark}. «${topic}» тақырыбы бойынша тест:\n1. Алдымен не істеу керек? A) Мақсатты анықтау B) Жұмысты тапсыру C) Тексеруді өткізу D) Нәтижені жою.\n2. Нәтижені қалай тексеруге болады? A) Кездейсоқ B) Критериймен C) Тексермеу D) Көршіден сұрау.\n\nОҚЫТУШЫҒА КІЛТ: 1 — A, 2 — B. Бұл көрсетуге арналған үлгі, пәндік мазмұнды тексеріңіз.`;
  if (prompt.includes('практикалық тапсырма құрастыр')) return ru
    ? `${mark}. Практическая работа по теме «${topic}».\n1. Изучите пример и выделите три основных шага.\n2. Выполните эти шаги для нового случая.\n3. Сравните результат с критериями и объясните одно улучшение.\nРезультат: выполненная работа и короткое пояснение. Критерии: точность 40, применение 40, объяснение 20 баллов.`
    : `${mark}. «${topic}» тақырыбы бойынша практикалық жұмыс.\n1. Үлгіні қарап, үш негізгі қадамды анықтаңыз.\n2. Осы қадамдарды жаңа жағдайға қолданыңыз.\n3. Нәтижені критериймен салыстырып, бір жақсартуды түсіндіріңіз.\nНәтиже: дайын жұмыс пен қысқа түсіндірме. Критерийлер: дәлдік 40, қолдану 40, түсіндіру 20 балл.`;
  if (prompt.includes('қолдау жоспарын') || prompt.includes('түзету-дамыту жоспарын')) return ru
    ? `${mark}. По введённым оценкам определите тему с наименьшим результатом. На следующем занятии: 5 минут повторения, 10 минут практики с подсказками, 5 минут самостоятельной проверки. Через неделю повторите короткое задание и сравните результаты. Вывод предварительный; план утверждает преподаватель.`
    : `${mark}. Енгізілген бағалардан нәтижесі төмен тақырыпты анықтаңыз. Келесі сабақта: 5 минут қайталау, 10 минут қолдаумен практика, 5 минут өздігінен тексеру. Бір аптадан кейін қысқа тапсырманы қайталап, нәтижелерді салыстырыңыз. Қорытынды алдын ала; жоспарды оқытушы бекітеді.`;
  return ru
    ? `${mark}. Для демонстрации можно начать с цели урока, предложить студентам пример и завершить проверкой по понятным критериям. После подключения вашего API здесь появится ответ модели на конкретный вопрос.`
    : `${mark}. Көрсету үшін сабақ мақсатын анықтап, студенттерге мысал беріп, соңында түсінікті критерийлер бойынша тексеруге болады. API қосылған соң мұнда нақты сұраққа модель жауабы шығады.`;
}

function send(res, status, data, origin) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': origin === allowedOrigin ? origin : allowedOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && origin !== allowedOrigin) return send(res, 403, { error: 'Origin not allowed' }, origin);
  if (req.method === 'OPTIONS') return send(res, 204, {}, origin);
  if (req.method === 'GET' && req.url === '/health') {
    return send(res, 200, { status: 'ok', aiConfigured: configured, provider: configured ? provider : 'demo' }, origin);
  }
  if (req.method !== 'POST' || req.url !== '/api/ai') return send(res, 404, { error: 'Not found' }, origin);
  if (origin !== allowedOrigin) return send(res, 403, { error: 'Origin required' }, origin);
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress;
  const now = Date.now();
  const prior = usage.get(ip);
  const window = prior && now - prior.start < 3600000 ? prior : { start: now, count: 0 };
  if (++window.count > 20) return send(res, 429, { error: 'Hourly request limit reached' }, origin);
  usage.set(ip, window);
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 30000) return send(res, 413, { error: 'Request too large' }, origin);
  }
  let payload;
  try { payload = JSON.parse(body); } catch { return send(res, 400, { error: 'Invalid JSON' }, origin); }
  const { prompt } = payload;
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 25000) return send(res, 400, { error: 'Invalid prompt' }, origin);
  if (!configured) return send(res, 200, { text: generateDemo(payload), demo: true }, origin);
  const day = new Date().toISOString().slice(0, 10);
  if (dailyUsage.day !== day) dailyUsage = { day, count: 0 };
  if (dailyUsage.count >= dailyLimit) return send(res, 429, { error: 'Daily AI request limit reached' }, origin);
  dailyUsage.count++;
  try {
    const anthropic = provider === 'anthropic';
    const upstream = await fetch(anthropic ? 'https://api.anthropic.com/v1/messages' : apiUrl, {
      method: 'POST',
      headers: anthropic
        ? { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
        : { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], max_tokens: 4096 }),
      signal: AbortSignal.timeout(90000),
    });
    const data = await upstream.json();
    if (!upstream.ok) return send(res, 502, { error: 'AI provider request failed', providerStatus: upstream.status }, origin);
    const text = anthropic ? data?.content?.filter(x => x.type === 'text').map(x => x.text).join('\n') : data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) return send(res, 502, { error: 'AI provider returned no text' }, origin);
    return send(res, 200, { text: text.trim() }, origin);
  } catch {
    return send(res, 502, { error: 'AI provider unavailable' }, origin);
  }
}).listen(port, '0.0.0.0', () => console.log(`UstazERA API listening on ${port}`));
