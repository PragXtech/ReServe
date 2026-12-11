import type { FoodBatchItem, NutritionalInfo } from '../../types/reserve';

export interface FoodAiAnalysis {
  estimatedPlates: number;
  category: FoodBatchItem['category'];
  storageTemp: FoodBatchItem['storageTemp'];
  caloriesPerPlate: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  dietaryTags: NutritionalInfo['dietaryTags'];
  allergens: string[];
  recommendedEdibilityHours: number;
  edibilityGuidance: string;
}

export interface FoodAnalysisResult {
  source: 'gemini' | 'fallback';
  model?: string;
  fallbackReason?: string;
  analysis: FoodAiAnalysis;
}

export interface NgoRequirementSuggestion {
  recommendedPlates: number;
  recommendedKg: number;
  foodCategories: string[];
  suggestedDeliveryTime: string;
  specialRequirements: string;
  rationale: string;
}

export interface NgoSmartMatchResult {
  recommendedDonationIds: string[];
  combinedPlates: number;
  coveragePercent: number;
  strategySummary: string;
  safetyNote: string;
}

export async function analyzeFoodWithGemini(payload: {
  foodName: string;
  quantityKg: number;
  foodDetails?: string;
  preparedAt?: string;
}): Promise<FoodAnalysisResult> {
  const res = await fetch('/api/ai/analyze-food', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to analyze food item.');
  }
  return data as FoodAnalysisResult;
}

export async function suggestNgoRequirementWithGemini(payload: {
  ngoName: string;
  location: string;
  capacityPlates?: number;
  contextNotes?: string;
}): Promise<{
  source: 'gemini' | 'fallback';
  fallbackReason?: string;
  suggestion: NgoRequirementSuggestion;
}> {
  const res = await fetch('/api/ai/ngo-assist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'requirement-suggestions',
      ...payload,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to generate NGO requirement suggestions.');
  }
  return data;
}

export async function suggestSmartNgoMatchingWithGemini(payload: {
  requirement: {
    requiredPlates: number;
    fulfilledPlates: number;
    foodCategories: string[];
    requiredDeliveryTime: string;
    location: string;
  };
  availableDonations: Array<{
    id: string;
    code: string;
    donorName: string;
    estimatedPlates: number;
    totalKg: number;
    categories: string[];
    edibilityHoursLeft: number;
    pickupLocation: string;
  }>;
}): Promise<{
  source: 'gemini' | 'fallback';
  fallbackReason?: string;
  match: NgoSmartMatchResult;
}> {
  const res = await fetch('/api/ai/ngo-assist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'smart-matching',
      ...payload,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to compute smart donor matching.');
  }
  return data;
}
