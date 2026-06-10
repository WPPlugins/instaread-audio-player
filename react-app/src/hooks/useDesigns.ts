/**
 * React hook for fetching and managing designs from backend API.
 * Uses mock designs when API is unavailable (matches audio_player_designs table for later integration).
 */

import { useState, useEffect } from 'react';
import { fetchDesigns, getMockDesigns, Design } from '@/api/designs';

export function useDesigns() {
    const [designs, setDesigns] = useState<Design[]>(() => getMockDesigns());
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function loadDesigns() {
            try {
                setLoading(true);
                const fetchedDesigns = await fetchDesigns();
                setDesigns(fetchedDesigns.length > 0 ? fetchedDesigns : getMockDesigns());
                setError(null);
            } catch (err) {
                setDesigns(getMockDesigns());
                setError(null);
            } finally {
                setLoading(false);
            }
        }

        loadDesigns();
    }, []);

    return {
        designs,
        loading,
        error
    };
}
