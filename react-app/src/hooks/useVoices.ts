/**
 * React hook for voices. Fetches from backend API.
 * Respects feature flags: Plus and Premium tiers can be disabled via constants.
 */

import { useState, useEffect, useMemo } from "react";
import type { Voice } from "@/api/voices";
import { fetchVoices, normalizeGender } from "@/api/voices";
import { ALLOWED_VOICE_TIERS } from "@/constants";

export function useVoices() {
  const [voices, setVoices] = useState<Voice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadVoices() {
      try {
        setLoading(true);
        const fetchedVoices = await fetchVoices();
        if (isMounted) {
          setVoices(fetchedVoices);
          setError(null);
        }
      } catch (err) {
        if (isMounted) {
          setError("Failed to load voices");
          console.error(err);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadVoices();

    return () => {
      isMounted = false;
    };
  }, []);

  const allowedSet = useMemo(() => new Set(ALLOWED_VOICE_TIERS), []);
  const filteredVoices = useMemo(
    () => voices.filter((v) => allowedSet.has((v.category || "standard") as "standard" | "plus" | "pro" | "premium")),
    [voices, allowedSet]
  );

  // Defence in depth: mapApiVoice() already normalises gender at the API
  // boundary, so these should always be exact-equal. Normalising again costs
  // nothing and means a voice can never go missing from the picker just because
  // it reached this array by some other path (a cached payload, a future
  // caller, a hand-built Voice in a test).
  const maleVoices = filteredVoices.filter((v) => normalizeGender(v.gender) === "male");
  const femaleVoices = filteredVoices.filter((v) => normalizeGender(v.gender) === "female");

  return {
    voices: filteredVoices,
    maleVoices,
    femaleVoices,
    loading,
    error,
  };
}
