/**
 * API client for fetching voices from backend
 */

import { API_BASE_URL } from "@/constants";

const BACKEND_URL = API_BASE_URL;

/** Voice data from the API */
export interface Voice {
    id: string;
    name: string;
    displayName: string;
    gender: 'male' | 'female';
    accent: string; // e.g., "American", "British", "Southern US"
    category: 'standard' | 'plus' | 'pro' | 'premium';
    previewUrl: string;
    isActive: boolean;
    providerId: number;
    tier?: string;
    tierCost?: string;
    language?: string;
}

/** API Response for voices endpoint */
interface ApiVoice {
    id: number;
    providerId: number;
    name: string;
    voice: string | null;
    gender: string;
    accent: string;
    isDefault: boolean;
    isActive: boolean;
    metadata: {
        model: string;
        avoice: string;
    };
    createdAt: string;
    proxyName: string;
    tier: string;
    previewAudioUrl: string;
    tierCost: string;
    language: string;
}

interface VoicesApiResponse {
    success: boolean;
    data: {
        voices: ApiVoice[];
        total: number;
    };
    timestamp: string;
}

/**
 * Map tier string from API to category
 */
function mapTierToCategory(tier: string): Voice['category'] {
    const tierLower = (tier || '').toLowerCase();
    if (tierLower === 'pro') return 'pro';
    if (tierLower === 'plus') return 'plus';
    if (tierLower === 'premium') return 'premium';
    return 'standard';
}

/**
 * Normalise a gender value coming from the API to the canonical lowercase form.
 *
 * Accepts anything the catalog has historically contained — 'Female', 'female ',
 * 'MALE' — and the known 'Make' typo. Anything unrecognised falls back to 'male'
 * rather than throwing, so one bad row can never blank the whole picker.
 *
 * Exported so the gender comparisons elsewhere can reuse it instead of
 * re-implementing `.toLowerCase().trim()` and drifting apart.
 */
export function normalizeGender(raw: unknown): 'male' | 'female' {
    const g = String(raw ?? '').toLowerCase().trim();
    if (g === 'female' || g === 'f') return 'female';
    if (g === 'male' || g === 'm' || g === 'make') return 'male';
    return 'male';
}

/**
 * Map API voice to frontend Voice interface
 */
function mapApiVoice(v: ApiVoice): Voice {
    // Use proxyName for displayName (e.g., "Robert || American" -> "Robert")
    const displayName = v.metadata?.avoice || v.name || '';

    return {
        id: String(v.id),
        name: displayName,
        displayName: displayName,
        // ⚠️ Canonical stored value is lowercase 'male' / 'female'; capitalise
        // only for display. Normalise HERE — this is the single boundary every
        // voice passes through, so every downstream `=== 'female'` is safe.
        //
        // trim() is load-bearing, not decoration: the catalog has held both
        // 'Female' and 'Female ' (trailing space). toLowerCase() alone turns the
        // latter into 'female ', which still fails an exact match and silently
        // hides the voice from the picker — the "filter Female + American shows
        // nothing" bug. Normalising only the case fixes half the problem.
        gender: normalizeGender(v.gender),
        accent: (v.accent || 'American').trim(),
        category: mapTierToCategory(v.tier),
        previewUrl: v.previewAudioUrl || '',
        isActive: v.isActive !== false,
        providerId: v.providerId,
        tier: v.tier,
        tierCost: v.tierCost,
        language: v.language || 'English',
    };
}

/**
 * Fetch all voices from backend API
 */
export async function fetchVoices(params?: {
    gender?: 'male' | 'female';
    accent?: string;
    category?: 'standard' | 'plus' | 'pro' | 'premium';
    providerId?: number;
}): Promise<Voice[]> {
    try {
        let url: string;

        if (params?.providerId) {
            // Fetch voices for specific provider
            url = `${BACKEND_URL}voices/by-provider/${params.providerId}`;
        } else {
            // Fetch all voices with optional filters
            const queryParams = new URLSearchParams();
            if (params?.gender) queryParams.append('gender', params.gender);
            if (params?.accent) queryParams.append('accent', params.accent);
            if (params?.category) queryParams.append('category', params.category);
            url = `${BACKEND_URL}voices${queryParams.toString() ? '?' + queryParams.toString() : ''}`;
        }

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Failed to fetch voices: ${response.statusText}`);
        }

        const json: VoicesApiResponse = await response.json();
        const voices = (json.data?.voices || json.data || []).map(mapApiVoice);
        return voices;
    } catch (error) {
        console.error('Error fetching voices:', error);
        return [];
    }
}

/**
 * Fetch a specific voice by ID
 */
export async function fetchVoiceById(id: string): Promise<Voice | null> {
    try {
        const response = await fetch(`${BACKEND_URL}voices/${id}`);

        if (!response.ok) {
            return null;
        }

        const json = await response.json();
        const v = json.data;
        if (!v) return null;

        return mapApiVoice(v);
    } catch (error) {
        console.error(`Error fetching voice ${id}:`, error);
        return null;
    }
}
