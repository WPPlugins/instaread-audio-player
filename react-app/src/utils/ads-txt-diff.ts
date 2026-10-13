/**
 * Compare the ads.txt we require against the one live on the partner's domain.
 *
 * ads.txt is an UNORDERED set (IAB ads.txt 1.1 §3.1), so this matches entries
 * by identity rather than by line position. A positional diff reports the whole
 * block as changed the moment the publisher adds one line at the top — on one
 * partner that made a perfectly correct `adpushup.com` entry look missing.
 *
 * Three outcomes the publisher can act on:
 *
 *   missing    we require it, the live file lacks it      → add it
 *   mistyped   same ad system, different value            → a transcription slip
 *   extra      live file has it, we do not require it     → their own networks
 *
 * `mistyped` is the one worth surfacing: dropped digits and truncated hashes in
 * a publisher or certification id look harmless but stop that SSP verifying the
 * inventory, so those bids go unfilled.
 */

export interface AdsTxtEntry {
    /** The line as written, trimmed, comment stripped. */
    raw: string;
    /** Ad-system domain, lowercased — e.g. `openx.com`. */
    domain: string;
    /** Publisher account id as written. */
    publisherId: string;
    /** DIRECT / RESELLER, uppercased. */
    relationship: string;
    /** Certification authority id (TAG-ID), the optional 4th field. */
    certAuthorityId: string;
}

export interface AdsTxtDiff {
    missing: AdsTxtEntry[];
    mistyped: { ours: AdsTxtEntry; theirs: AdsTxtEntry }[];
    extra: AdsTxtEntry[];
    matchedCount: number;
    /** True when every entry we require is present and exact. */
    ok: boolean;
}

function isSignificant(line: string): boolean {
    const t = line.trim();
    return t.length > 0 && !t.startsWith('#');
}

export function parseAdsTxtLine(line: string): AdsTxtEntry | null {
    const raw = line.trim().replace(/\s*#.*$/, '').trim();
    if (!raw) return null;
    // Publishers are inconsistent about spacing ("a.com,1, RESELLER,xyz"),
    // so split on comma and trim rather than relying on a fixed format.
    const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    return {
        raw,
        domain: parts[0].toLowerCase(),
        publisherId: parts[1],
        relationship: (parts[2] || '').toUpperCase(),
        certAuthorityId: (parts[3] || '').toLowerCase(),
    };
}

export function parseAdsTxt(content: string): AdsTxtEntry[] {
    return (content || '')
        .split(/\r?\n/)
        .filter(isSignificant)
        .map(parseAdsTxtLine)
        .filter((e): e is AdsTxtEntry => e !== null);
}

/** Full identity. The cert id counts: a truncated one fails verification too. */
function identity(e: AdsTxtEntry): string {
    return [e.domain, e.publisherId.toLowerCase(), e.relationship, e.certAuthorityId].join('|');
}

/** Same ad system, same account — so only the cert id can differ. */
function strictPairKey(e: AdsTxtEntry): string {
    return `${e.domain}|${e.relationship}|${e.publisherId.toLowerCase()}`;
}

/** Same ad system only — catches a mistyped account id. */
function pairKey(e: AdsTxtEntry): string {
    return `${e.domain}|${e.relationship}`;
}

export function diffAdsTxt(ourContent: string, liveContent: string): AdsTxtDiff {
    const ours = parseAdsTxt(ourContent);
    const theirs = parseAdsTxt(liveContent);

    const theirIds = new Set(theirs.map(identity));
    const ourIds = new Set(ours.map(identity));

    const onlyOurs = ours.filter((e) => !theirIds.has(identity(e)));
    const leftover = theirs.filter((e) => !ourIds.has(identity(e)));
    const matchedCount = ours.length - onlyOurs.length;

    // Pair strictly first, then loosen. Without the strict pass a publisher who
    // lists the same ad system several times could have a typo paired against
    // the wrong sibling line and reported as two unrelated problems.
    const remaining = [...leftover];
    const takeMatch = (e: AdsTxtEntry): AdsTxtEntry | undefined => {
        for (const keyFn of [strictPairKey, pairKey]) {
            const i = remaining.findIndex((c) => keyFn(c) === keyFn(e));
            if (i !== -1) return remaining.splice(i, 1)[0];
        }
        return undefined;
    };

    const mistyped: { ours: AdsTxtEntry; theirs: AdsTxtEntry }[] = [];
    const missing: AdsTxtEntry[] = [];
    for (const e of onlyOurs) {
        const counterpart = takeMatch(e);
        if (counterpart) mistyped.push({ ours: e, theirs: counterpart });
        else missing.push(e);
    }

    return {
        missing,
        mistyped,
        extra: remaining,
        matchedCount,
        ok: missing.length === 0 && mistyped.length === 0,
    };
}

/**
 * Where this site's ads.txt might live, best candidate first.
 *
 * The IAB spec puts it at the host root, and that stays preferred. But a
 * WordPress install in a subdirectory commonly keeps it beside that install —
 * one publisher serves `/b/ads.txt` and 404s at the root — and reporting all
 * 241 of their entries as missing is both wrong and alarming.
 *
 * `homeUrl` comes from WordPress's own `home_url()`, so the subdirectory is
 * whatever this site actually uses. No paths are invented.
 */
export function adsTxtCandidateUrls(origin: string, homeUrl?: string): string[] {
    const urls = [`${origin.replace(/\/+$/, '')}/ads.txt`];
    try {
        if (homeUrl) {
            const u = new URL(homeUrl);
            const path = u.pathname.replace(/\/+$/, '');
            if (path && path !== '/') {
                const withPath = `${u.origin}${path}/ads.txt`;
                if (!urls.includes(withPath)) urls.push(withPath);
            }
        }
    } catch {
        // A malformed home_url is not worth failing the check over.
    }
    return urls;
}
