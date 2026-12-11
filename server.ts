import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const cleanedPath = parsed.pathname
      .replace(/\/(rest|auth|storage|realtime)\/v1\/?$/i, '')
      .replace(/\/+$/, '');
    return `${parsed.origin}${cleanedPath}`;
  } catch {
    return trimmed
      .replace(/\/(rest|auth|storage|realtime)\/v1\/?$/i, '')
      .replace(/\/+$/, '');
  }
}

function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function isLocalhostHost(host: string): boolean {
  const lower = host.trim().toLowerCase();
  return (
    lower.startsWith('localhost') ||
    lower.startsWith('127.0.0.1') ||
    lower.startsWith('[::1]') ||
    lower.startsWith('0.0.0.0')
  );
}

function normalizeOriginUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === 'MY_APP_URL') return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

function resolvePublicAppUrl(req?: Request): string {
  const envOrigin = normalizeOriginUrl(process.env.APP_URL);
  if (envOrigin && !isLocalhostHost(new URL(envOrigin).host)) {
    return envOrigin;
  }

  if (req) {
    const forwardedHost = (req.get('x-forwarded-host') || req.get('host') || '')
      .split(',')[0]
      .trim();
    const forwardedProto = (req.get('x-forwarded-proto') || req.protocol || 'https')
      .split(',')[0]
      .trim();
    if (forwardedHost && !isLocalhostHost(forwardedHost)) {
      const proto = forwardedProto === 'http' ? 'http' : 'https';
      const candidate = normalizeOriginUrl(`${proto}://${forwardedHost}`);
      if (candidate) return candidate;
    }
  }

  return envOrigin;
}

function getPublicClientConfig(req?: Request) {
  const supabaseUrl = normalizeSupabaseUrl(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  );
  const supabasePublishableKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const googleMapsApiKey = (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();

  // Safety guard: never expose service_role / secret keys to the browser
  const looksLikeSecretKey = /service_role|sb_secret_/i.test(supabasePublishableKey);
  const safePublishableKey = looksLikeSecretKey ? '' : supabasePublishableKey;
  const appUrl = resolvePublicAppUrl(req);

  return {
    supabaseUrl,
    supabasePublishableKey: safePublishableKey,
    googleMapsApiKey,
    appUrl,
    supabaseConfigured: Boolean(supabaseUrl && safePublishableKey),
    mapsConfigured: Boolean(googleMapsApiKey),
    aiConfigured: isGeminiConfigured(),
  };
}

function createGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Gemini request failed.');
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; status?: string; code?: number } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // plain text message
  }
  return raw.slice(0, 220);
}

async function generateGeminiContent(
  ai: GoogleGenAI,
  contents: string,
  config: Record<string, unknown>,
): Promise<{ text: string; modelUsed: string }> {
  try {
    const primary = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        ...config,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    const text = primary.text?.trim() || '';
    if (text) return { text, modelUsed: 'gemini-4-hydrogen' };
  } catch (err: unknown) {
    const msg = formatGeminiError(err);
    const isTransient = /503|UNAVAILABLE|high demand|overloaded|deadline|timeout/i.test(msg);
    if (!isTransient) throw err;
    console.warn('gemini-4-hydrogen busy, retrying with gemini-3.5-flash-lite:', msg);
  }

  const lite = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents,
    config,
  });
  return { text: lite.text?.trim() || '', modelUsed: 'gemini-3.5-flash-lite' };
}

function buildFallbackFoodAnalysis(foodName: string, quantityKg: number, details: string) {
  const lower = `${foodName} ${details}`.toLowerCase();
  const kg = Number.isFinite(quantityKg) && quantityKg > 0 ? quantityKg : 10;

  let category: 'Cooked Meals' | 'Bakery & Breads' | 'Fresh Produce' | 'Desserts & Sweets' | 'Beverages' =
    'Cooked Meals';
  let platesPerKg = 4;
  let storageTemp: 'Hot (>60°C)' | 'Ambient' | 'Chilled (2–6°C)' = 'Hot (>60°C)';
  let recommendedEdibilityHours = 4;
  let caloriesPerPlate = 480;
  let proteinGrams = 15;
  let carbsGrams = 68;
  let fatGrams = 13;

  if (/bread|croissant|bun|cake|pastry|bakery|focaccia|sourdough|muffin/.test(lower)) {
    category = 'Bakery & Breads';
    platesPerKg = 5;
    storageTemp = 'Ambient';
    recommendedEdibilityHours = 8;
    caloriesPerPlate = 340;
    proteinGrams = 10;
    carbsGrams = 54;
    fatGrams = 9;
  } else if (/fruit|salad|vegetable|produce|greens/.test(lower)) {
    category = 'Fresh Produce';
    platesPerKg = 4.5;
    storageTemp = 'Chilled (2–6°C)';
    recommendedEdibilityHours = 12;
    caloriesPerPlate = 190;
    proteinGrams = 6;
    carbsGrams = 34;
    fatGrams = 3;
  } else if (/sweet|gulab|halwa|payasam|dessert|laddu|kheer/.test(lower)) {
    category = 'Desserts & Sweets';
    platesPerKg = 7;
    storageTemp = 'Chilled (2–6°C)';
    recommendedEdibilityHours = 6;
    caloriesPerPlate = 310;
    proteinGrams = 6;
    carbsGrams = 48;
    fatGrams = 11;
  } else if (/juice|buttermilk|lassi|tea|coffee|drink|beverage/.test(lower)) {
    category = 'Beverages';
    platesPerKg = 4;
    storageTemp = 'Chilled (2–6°C)';
    recommendedEdibilityHours = 5;
    caloriesPerPlate = 140;
    proteinGrams = 3;
    carbsGrams = 26;
    fatGrams = 2;
  }

  const allergens: string[] = [];
  if (/paneer|ghee|butter|cream|milk|curd|raita|cheese|lassi/.test(lower)) allergens.push('Dairy');
  if (/roti|naan|parotta|bread|wheat|croissant|sourdough|focaccia|pasta/.test(lower)) allergens.push('Gluten');
  if (/cashew|almond|peanut|nut/.test(lower)) allergens.push('Tree Nuts');

  const dietaryTags: Array<'Vegetarian' | 'Vegan' | 'Halal' | 'Gluten-Free' | 'Dairy-Free' | 'Nut-Free'> = [];
  if (!/chicken|mutton|fish|prawn|egg|meat|lamb/.test(lower)) {
    dietaryTags.push('Vegetarian');
    if (allergens.indexOf('Dairy') === -1 && /vegan|coconut|salad|fruit|dal/.test(lower)) {
      dietaryTags.push('Vegan');
    }
  }
  if (!allergens.includes('Tree Nuts')) dietaryTags.push('Nut-Free');
  if (!allergens.includes('Gluten')) dietaryTags.push('Gluten-Free');

  return {
    estimatedPlates: Math.max(4, Math.round(kg * platesPerKg)),
    category,
    storageTemp,
    caloriesPerPlate,
    proteinGrams,
    carbsGrams,
    fatGrams,
    dietaryTags,
    allergens: allergens.length > 0 ? allergens : ['None declared'],
    recommendedEdibilityHours,
    edibilityGuidance:
      storageTemp === 'Hot (>60°C)'
        ? `Keep sealed above 60°C and complete NGO handover within ${recommendedEdibilityHours} hours of preparation.`
        : storageTemp === 'Chilled (2–6°C)'
          ? `Maintain chilled between 2–6°C in covered food-grade trays and serve within ${recommendedEdibilityHours} hours.`
          : `Store in dry, sealed food-grade cartons away from moisture and distribute within ${recommendedEdibilityHours} hours.`,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req: Request, res: Response) => {
    const cfg = getPublicClientConfig(req);
    res.json({
      status: 'ok',
      app: 'ReServe',
      version: '3.0.0',
      appUrl: cfg.appUrl,
      supabaseConfigured: cfg.supabaseConfigured,
      mapsConfigured: cfg.mapsConfigured,
      aiConfigured: cfg.aiConfigured,
    });
  });

  // Exposes ONLY public client-safe Supabase URL & Publishable Key (and optional Maps browser key)
  app.get('/api/config', (req: Request, res: Response) => {
    res.json(getPublicClientConfig(req));
  });

  // 1. AI Food Quantity, Plate Estimation, Category, Nutrition & Edibility Guidance
  app.post('/api/ai/analyze-food', async (req: Request, res: Response) => {
    try {
      const { foodName, quantityKg, foodDetails, preparedAt } = req.body as {
        foodName?: string;
        quantityKg?: number;
        foodDetails?: string;
        preparedAt?: string;
      };

      const cleanName = typeof foodName === 'string' ? foodName.trim().slice(0, 200) : '';
      const cleanKg = Number(quantityKg) > 0 ? Number(quantityKg) : 10;
      const cleanDetails = typeof foodDetails === 'string' ? foodDetails.trim().slice(0, 500) : '';
      const cleanPrepared = typeof preparedAt === 'string' ? preparedAt.trim().slice(0, 80) : '';

      if (!cleanName) {
        res.status(400).json({ error: 'Food name is required for AI analysis.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.json({
          source: 'fallback',
          fallbackReason: 'GEMINI_API_KEY is not configured in server secrets.',
          analysis: buildFallbackFoodAnalysis(cleanName, cleanKg, cleanDetails),
        });
        return;
      }

      const prompt = [
        `Analyze this surplus food donation batch for ReServe (an Indian FoodTech food rescue platform):`,
        `- Food item: ${cleanName}`,
        `- Quantity: ${cleanKg} kg`,
        cleanPrepared ? `- Prepared at: ${cleanPrepared}` : '',
        cleanDetails ? `- Notes: ${cleanDetails}` : '',
        `Estimate realistic serving plates (standard community meal portion ~220g–280g for cooked meals, ~150g–200g for bakery), food category, holding temperature, nutritional values per plate, dietary tags, common allergens, and safe edibility window in hours.`,
      ]
        .filter(Boolean)
        .join('\n');

      const { text: rawText, modelUsed } = await generateGeminiContent(ai, prompt, {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            estimatedPlates: { type: Type.INTEGER },
            category: {
              type: Type.STRING,
              enum: [
                'Cooked Meals',
                'Bakery & Breads',
                'Fresh Produce',
                'Desserts & Sweets',
                'Beverages',
              ],
            },
            storageTemp: {
              type: Type.STRING,
              enum: ['Hot (>60°C)', 'Ambient', 'Chilled (2–6°C)'],
            },
            caloriesPerPlate: { type: Type.INTEGER },
            proteinGrams: { type: Type.INTEGER },
            carbsGrams: { type: Type.INTEGER },
            fatGrams: { type: Type.INTEGER },
            dietaryTags: {
              type: Type.ARRAY,
              items: {
                type: Type.STRING,
                enum: ['Vegetarian', 'Vegan', 'Halal', 'Gluten-Free', 'Dairy-Free', 'Nut-Free'],
              },
            },
            allergens: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            recommendedEdibilityHours: { type: Type.NUMBER },
            edibilityGuidance: { type: Type.STRING },
          },
          required: [
            'estimatedPlates',
            'category',
            'storageTemp',
            'caloriesPerPlate',
            'proteinGrams',
            'carbsGrams',
            'fatGrams',
            'dietaryTags',
            'allergens',
            'recommendedEdibilityHours',
            'edibilityGuidance',
          ],
        },
      });

      if (!rawText) {
        res.json({
          source: 'fallback',
          fallbackReason: 'Empty response from Gemini model.',
          analysis: buildFallbackFoodAnalysis(cleanName, cleanKg, cleanDetails),
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        source: 'gemini',
        model: modelUsed,
        analysis: parsed,
      });
    } catch (err: unknown) {
      const errMessage = formatGeminiError(err);
      console.error('Gemini analyze-food error:', errMessage);
      const { foodName = 'Surplus Meal', quantityKg = 10, foodDetails = '' } = req.body || {};
      res.json({
        source: 'fallback',
        fallbackReason: errMessage,
        analysis: buildFallbackFoodAnalysis(String(foodName), Number(quantityKg), String(foodDetails)),
      });
    }
  });

  // 2. AI NGO Assistance: Requirement Suggestions & Smart Multi-Donor Matching
  app.post('/api/ai/ngo-assist', async (req: Request, res: Response) => {
    try {
      const { mode, ngoName, location, capacityPlates, contextNotes, requirement, availableDonations } =
        req.body as {
          mode?: 'requirement-suggestions' | 'smart-matching';
          ngoName?: string;
          location?: string;
          capacityPlates?: number;
          contextNotes?: string;
          requirement?: {
            requiredPlates: number;
            fulfilledPlates: number;
            foodCategories: string[];
            requiredDeliveryTime: string;
            location: string;
          };
          availableDonations?: Array<{
            id: string;
            code: string;
            donorName: string;
            estimatedPlates: number;
            totalKg: number;
            categories: string[];
            edibilityHoursLeft: number;
            pickupLocation: string;
          }>;
        };

      const ai = createGeminiClient();

      if (mode === 'requirement-suggestions') {
        const cap = Number(capacityPlates) > 0 ? Number(capacityPlates) : 200;
        const fallbackSuggestion = {
          recommendedPlates: Math.min(cap, 200),
          recommendedKg: Math.round(Math.min(cap, 200) * 0.25),
          foodCategories: ['Cooked Meals', 'Bakery & Breads'],
          suggestedDeliveryTime: 'Today, 8:00 PM',
          specialRequirements: 'Warm vegetarian meals in sealed stainless or food-grade containers; low spice preferred.',
          rationale: `Estimated for ${ngoName || 'community kitchen'} based on ${cap}-plate daily capacity (~250g per plate).`,
        };

        if (!ai) {
          res.json({
            source: 'fallback',
            fallbackReason: 'GEMINI_API_KEY is not configured in server secrets.',
            suggestion: fallbackSuggestion,
          });
          return;
        }

        const prompt = [
          `Suggest a clear, practical food requirement entry for an NGO community kitchen on ReServe:`,
          `- NGO Name: ${ngoName || 'Community Kitchen'}`,
          `- Location: ${location || 'Bengaluru'}`,
          `- Daily Plate Capacity: ${cap}`,
          contextNotes ? `- Coordinator notes: ${contextNotes}` : '- Context: Evening community meal distribution',
          `Return concise values that assist the coordinator without assuming medical claims.`,
        ].join('\n');

        const { text: rawText, modelUsed } = await generateGeminiContent(ai, prompt, {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendedPlates: { type: Type.INTEGER },
              recommendedKg: { type: Type.INTEGER },
              foodCategories: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING,
                  enum: ['Cooked Meals', 'Bakery & Breads', 'Fresh Produce', 'Desserts & Sweets', 'Beverages'],
                },
              },
              suggestedDeliveryTime: { type: Type.STRING },
              specialRequirements: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
            required: [
              'recommendedPlates',
              'recommendedKg',
              'foodCategories',
              'suggestedDeliveryTime',
              'specialRequirements',
              'rationale',
            ],
          },
        });

        const parsed = rawText ? JSON.parse(rawText) : fallbackSuggestion;
        res.json({ source: 'gemini', model: modelUsed, suggestion: parsed });
        return;
      }

      // Smart Multi-Donor Matching Mode
      const donationsList = Array.isArray(availableDonations) ? availableDonations : [];
      const remainingNeeded = Math.max(
        0,
        (requirement?.requiredPlates || 200) - (requirement?.fulfilledPlates || 0),
      );

      // Deterministic greedy fallback sorted by shortest safe edibility window first
      const sortedFallback = [...donationsList].sort(
        (a, b) => (a.edibilityHoursLeft || 6) - (b.edibilityHoursLeft || 6),
      );
      const pickedIds: string[] = [];
      let pickedPlates = 0;
      for (const d of sortedFallback) {
        if (pickedPlates >= remainingNeeded && pickedIds.length > 0) break;
        pickedIds.push(d.id);
        pickedPlates += d.estimatedPlates;
      }

      const fallbackMatch = {
        recommendedDonationIds: pickedIds,
        combinedPlates: pickedPlates,
        coveragePercent:
          remainingNeeded > 0 ? Math.min(100, Math.round((pickedPlates / remainingNeeded) * 100)) : 100,
        strategySummary:
          pickedIds.length > 0
            ? `Combine ${pickedIds.length} donor batch(es) totaling ${pickedPlates} plates to fulfill the remaining ${remainingNeeded}-plate gap, prioritizing earlier edibility deadlines.`
            : 'No open surplus donations currently match this gap.',
        safetyNote: 'Verify temperature and edibility deadlines before confirming each donor pickup.',
      };

      if (!ai || donationsList.length === 0) {
        res.json({
          source: 'fallback',
          fallbackReason: !ai
            ? 'GEMINI_API_KEY is not configured in server secrets.'
            : 'No available donations to analyze.',
          match: fallbackMatch,
        });
        return;
      }

      const prompt = [
        `You are a food rescue dispatch advisor for ReServe.`,
        `NGO Requirement: Needs ${remainingNeeded} additional plates (Total target: ${requirement?.requiredPlates || 200} plates, categories: ${(requirement?.foodCategories || []).join(', ')}, deadline: ${requirement?.requiredDeliveryTime || 'Tonight'}, location: ${requirement?.location || 'Bengaluru'}).`,
        `Available Surplus Donations:`,
        ...donationsList.map(
          (d) =>
            `- ID="${d.id}" (${d.code}): ${d.donorName}, ${d.estimatedPlates} plates (${d.totalKg} kg), categories: ${d.categories.join('/')}, edibility window: ${d.edibilityHoursLeft}h left, pickup: ${d.pickupLocation}`,
        ),
        `Select the best combination of donation IDs from the list above to meet or get closest to ${remainingNeeded} plates while prioritizing urgent edibility windows and category fit. Only return IDs that exist in the list above.`,
      ].join('\n');

      const { text: rawText, modelUsed } = await generateGeminiContent(ai, prompt, {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendedDonationIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            combinedPlates: { type: Type.INTEGER },
            coveragePercent: { type: Type.INTEGER },
            strategySummary: { type: Type.STRING },
            safetyNote: { type: Type.STRING },
          },
          required: [
            'recommendedDonationIds',
            'combinedPlates',
            'coveragePercent',
            'strategySummary',
            'safetyNote',
          ],
        },
      });

      const parsed = rawText ? JSON.parse(rawText) : fallbackMatch;
      const validIds = new Set(donationsList.map((d) => d.id));
      parsed.recommendedDonationIds = Array.isArray(parsed.recommendedDonationIds)
        ? parsed.recommendedDonationIds.filter((id: string) => validIds.has(id))
        : fallbackMatch.recommendedDonationIds;

      res.json({ source: 'gemini', model: modelUsed, match: parsed });
    } catch (err: unknown) {
      const errMessage = formatGeminiError(err);
      console.error('Gemini ngo-assist error:', errMessage);
      res.status(502).json({ error: errMessage });
    }
  });

  // 3. ReServe AI Assistant (Chat & Voice)
  app.post('/api/assistant', async (req: Request, res: Response) => {
    try {
      const { message, role, contextSummary, history } = req.body as {
        message?: string;
        role?: string;
        contextSummary?: string;
        history?: Array<{ sender: 'user' | 'assistant'; text: string }>;
      };

      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.json({
          source: 'fallback',
          reply:
            'Fallback guidance (GEMINI_API_KEY not configured): Use Create Donation to estimate plates (~4 plates/kg for cooked meals), NGO Matched Donations to coordinate multi-donor batches, and Delivery Navigation to launch Google Maps directions.',
        });
        return;
      }

      const roleLabel = role || 'Guest';
      const systemInstruction = [
        'You are the ReServe AI Assistant for the ReServe food rescue and redistribution platform ("Serving What\'s Needed. Saving What\'s Wasted.").',
        `Current user role: ${roleLabel}.`,
        'Provide concise, practical, actionable guidance (2-4 short sentences or a compact list) tailored to food rescue logistics, plate & nutrition estimation, multi-donor NGO matching, edibility deadlines, discounted late-night meals, and delivery coordination.',
        'Remind users that AI suggestions assist human judgment on food safety and acceptance. Do not discuss environmental/CO2 impact dashboards since they are not part of ReServe. Use clean plain text without markdown headers.',
        contextSummary ? `Live operational snapshot:\n${contextSummary}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h) => `${h.sender === 'user' ? 'User' : 'Assistant'}: ${h.text}`)
            .join('\n')
        : '';

      const prompt = recentHistory
        ? `${recentHistory}\nUser: ${message.trim()}`
        : message.trim();

      const { text: reply, modelUsed } = await generateGeminiContent(ai, prompt, {
        systemInstruction,
      });

      if (!reply) {
        res.status(502).json({ error: 'Empty response received from Gemini model.' });
        return;
      }

      res.json({ source: 'gemini', model: modelUsed, reply });
    } catch (err: unknown) {
      const errMessage = formatGeminiError(err);
      console.error('ReServe AI Assistant error:', errMessage);
      res.status(502).json({ error: errMessage });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ReServe V3 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
