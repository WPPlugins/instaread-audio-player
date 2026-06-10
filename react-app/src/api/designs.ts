/**
 * API client for fetching player designs from backend.
 * Mock data matches audio_player_designs table (id, name, slug) for easy integration later.
 */

import { API_BASE_URL } from "@/constants";

const BACKEND_URL = API_BASE_URL;

export interface Design {
    id: number | string;
    name: string;
    slug: string;
}

/** Mock designs matching DB table audio_player_designs - use until backend designs endpoint is wired */
export const MOCK_DESIGNS: Design[] = [
    { id: 1, name: "Compact Player", slug: "compact_player" },
    { id: 2, name: "Acoustic Player", slug: "acoustic_player" },
    { id: 3, name: "Compact Acoustic Player", slug: "compact_acoustic_player" },
];

export function getMockDesigns(): Design[] {
    return [...MOCK_DESIGNS];
}

export interface DesignsResponse {
    designs: Design[];
    total: number;
}

interface ApiResponse<T> {
    success: boolean;
    data: T;
    timestamp: string;
}

/**
 * Fetch all designs from backend API. Falls back to mock designs when API is unavailable.
 */
export async function fetchDesigns(): Promise<Design[]> {
    if (!BACKEND_URL) {
        return getMockDesigns();
    }
    try {
        const response = await fetch(`${BACKEND_URL}designs`);

        if (!response.ok) {
            return getMockDesigns();
        }

        const json: ApiResponse<DesignsResponse> = await response.json();
        const list = json.data?.designs || [];
        if (list.length === 0) return getMockDesigns();

        const designs = list.map((d: any) => ({
            id: d.id ?? d._id,
            name: d.name ?? d._name ?? "",
            slug: d.slug ?? String(d.id ?? d._id ?? "").toLowerCase().replace(/\s+/g, "_"),
        }));
        return designs;
    } catch (error) {
        console.warn('Designs API unavailable, using mock designs:', error);
        return getMockDesigns();
    }
}

/**
 * Fetch a specific design by ID
 */
export async function fetchDesignById(id: string): Promise<Design | null> {
    try {
        const response = await fetch(`${BACKEND_URL}designs/${id}`);

        if (!response.ok) {
            return null;
        }

        const json: ApiResponse<Design> = await response.json();
        const d = json.data;
        if (!d) return null;

        return {
            id: (d as any).id ?? (d as any)._id,
            name: (d as any).name ?? (d as any)._name ?? "",
            slug: (d as any).slug ?? String((d as any).id ?? (d as any)._id ?? "").toLowerCase().replace(/\s+/g, "_"),
        };
    } catch (error) {
        console.error(`Error fetching design ${id}:`, error);
        return null;
    }
}
