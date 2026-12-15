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
    // 2026-07-28: compact_player is now the waveform-based V2 layout;
    // the legacy range-input seekbar variant has been retired.
    { id: 1, name: "Compact Player", slug: "compact_player" },
    { id: 2, name: "Acoustic Player", slug: "acoustic_player" },
    { id: 3, name: "Compact Acoustic Player", slug: "compact_acoustic_player" },
    // 2026-09-04: ad-free variants (compact_player_ad_free id=34,
    // acoustic_player_ad_free id=35) live in audio_player_designs now
    // and reach the picker via the API. Kept here only as an offline
    // fallback for when the designs endpoint is unreachable.
    { id: 34, name: "Compact Player (Ad-Free)", slug: "compact_player_ad_free" },
    { id: 35, name: "Acoustic Player (Ad-Free)", slug: "acoustic_player_ad_free" },
    // Custom design (hellomagazine_player.jsp). No audio_player_designs row:
    // older plugin versions list every row that API returns, so it would show
    // to every customer. Comes in via PREVIEW_ONLY_SLUGS below instead, and
    // PlayerConfiguration keeps it locked until showCustomDesigns is true.
    { id: "custom_hellomagazine", name: "Slim Player", slug: "custom_hellomagazine" },
];

/**
 * Slugs that must appear in the design picker EVEN IF the backend API
 * doesn't return them yet. Use this for design variants that are already
 * built + previewable in the React app but not yet inserted into the
 * audio_player_designs DB table. Once the DB row lands, the API will
 * return the design naturally and the fallback merge becomes a no-op.
 *
 * REMOVE the slug from this list as soon as the DB row is added.
 *
 * Add a slug here only while a new design ships in the React app before
 * its DB migration. Exception: custom_* designs stay here permanently
 * (no DB row on purpose, see MOCK_DESIGNS).
 */
const PREVIEW_ONLY_SLUGS = new Set<string>(["custom_hellomagazine"]);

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
 * Merge PREVIEW_ONLY_SLUGS into an API-returned design list so preview-only
 * designs (built in the React app, not yet in the DB) still show up in the
 * picker. API is authoritative for anything it returns; PREVIEW_ONLY entries
 * are appended only if the API list doesn't already contain that slug. Once
 * the DB row lands and the API returns it, the merge is a no-op — nothing
 * else in the app changes.
 */
function mergePreviewOnlyDesigns(fromApi: Design[]): Design[] {
    const apiSlugs = new Set(fromApi.map(d => d.slug));
    const extras = MOCK_DESIGNS.filter(
        d => PREVIEW_ONLY_SLUGS.has(d.slug) && !apiSlugs.has(d.slug),
    );
    return extras.length ? [...fromApi, ...extras] : fromApi;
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
        return mergePreviewOnlyDesigns(designs);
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
