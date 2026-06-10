/**
 * React hook for voices. Fetches from backend API.
 * Respects feature flags: Plus and Premium tiers can be disabled via constants.
 */

import { useState, useEffect, useMemo } from "react";
import type { Voice } from "@/api/voices";
import { fetchVoices } from "@/api/voices";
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

  const maleVoices = filteredVoices.filter((v) => v.gender === "male");
  const femaleVoices = filteredVoices.filter((v) => v.gender === "female");

  return {
    voices: filteredVoices,
    maleVoices,
    femaleVoices,
    loading,
    error,
  };
}
