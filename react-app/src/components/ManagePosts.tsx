import { useState, useEffect, useRef } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio";
import { FormData } from "@/types";

type PlayerActivationOption =
  | "enable_all"
  | "enable_date_range"
  | "enable_specific"
  | "manual";

type DateFilterType = "after" | "before" | "between";

interface ManagePostsProps {
  formData: FormData;
  onChange?: (data: {
    option: PlayerActivationOption;
    dateRange?: {
      filterType: DateFilterType;
      date?: string;
      startDate?: string;
      endDate?: string;
    };
    manualSlugs?: string[];
    manualTags?: string[];
    excludedUrls?: string[];
    includeSlugs?: string[];
    includeTags?: string[];
    includeUrls?: string[];
    excludedPageClasses?: string[];
  }) => void;
  onSubmit?: (data: {
    option: PlayerActivationOption;
    dateRange?: {
      filterType: DateFilterType;
      date?: string;
      startDate?: string;
      endDate?: string;
    };
    manualSlugs?: string[];
    manualTags?: string[];
    excludedUrls?: string[];
    includeSlugs?: string[];
    includeTags?: string[];
    includeUrls?: string[];
  }) => void;
  // Called when the "Enable On Content Types" checkbox row changes. Kept
  // separate from onChange (which only carries managePosts fields) so the
  // parent component can update formData.enabledPostTypes directly without
  // reshaping the existing onChange contract that Register.tsx +
  // SettingsManager.tsx both consume today.
  onEnabledPostTypesChange?: (map: Record<string, boolean>) => void;
  readOnly?: boolean;
}

export default function ManagePosts({ formData, onChange, onSubmit, onEnabledPostTypesChange, readOnly = false }: ManagePostsProps) {
  const managePostsData = formData.managePosts || { option: "enable_all" };

  const [selectedOption, setSelectedOption] = useState<PlayerActivationOption>(managePostsData.option);
  const [dateFilterType, setDateFilterType] = useState<DateFilterType>(managePostsData.dateRange?.filterType || "after");

  // Parse dates from formData if they exist
  // Handles both YYYY-MM-DD (from backend sync) and DD/MM/YYYY (from frontend form)
  const parseDate = (dateString?: string): Date | null => {
    if (!dateString) return null;
    // YYYY-MM-DD format (from backend)
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [year, month, day] = dateString.split('-');
      return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    }
    // DD/MM/YYYY format (from frontend)
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateString)) {
      const [day, month, year] = dateString.split('/');
      return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    }
    return null;
  };

  const [dateValue, setDateValue] = useState<Date | null>(parseDate(managePostsData.dateRange?.date));
  const [startDate, setStartDate] = useState<Date | null>(parseDate(managePostsData.dateRange?.startDate));
  const [endDate, setEndDate] = useState<Date | null>(parseDate(managePostsData.dateRange?.endDate));

  // Manual post slugs (Categories) state
  const [manualPostSlugs, setManualPostSlugs] = useState<string[]>(managePostsData.manualSlugs || []);
  const [manualTags, setManualTags] = useState<string[]>(managePostsData.manualTags || []);
  const [manualInputValue, setManualInputValue] = useState<string>("");

  // Excluded URLs state
  const [excludedUrls, setExcludedUrls] = useState<string[]>(managePostsData.excludedUrls || []);
  const [urlInputValue, setUrlInputValue] = useState<string>("");

  // Include list state — for the "enable_specific" whitelist mode. Kept
  // separate from manualSlugs/excludedUrls so a customer who toggles between
  // whitelist and blacklist modes doesn't lose either configuration.
  const [includeSlugs, setIncludeSlugs] = useState<string[]>(managePostsData.includeSlugs || []);
  // Tags are a separate WP taxonomy from categories — a series grouped by
  // tag (spanning several categories) can't be targeted by category at all.
  const [includeTags, setIncludeTags] = useState<string[]>(managePostsData.includeTags || []);
  const [includeUrls, setIncludeUrls] = useState<string[]>(managePostsData.includeUrls || []);
  const [includeUrlInputValue, setIncludeUrlInputValue] = useState<string>("");

  // Blacklist mode: page body classes that switch the player off (section 4).
  const [excludedPageClasses, setExcludedPageClasses] = useState<string[]>(managePostsData.excludedPageClasses || []);
  const [pageClassInputValue, setPageClassInputValue] = useState<string>("");

  // Categories state
  const [availableCategories, setAvailableCategories] = useState<{ id: number, name: string, slug: string }[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);

  // Tags state. Sites often carry hundreds of tags (vs a handful of
  // categories), so the endpoint returns them count-DESC and we keep that
  // order — most-used first is more useful than alphabetical here.
  const [availableTags, setAvailableTags] = useState<{ id: number, name: string, slug: string, count?: number }[]>([]);
  const [loadingTags, setLoadingTags] = useState(false);
  // Search filter for the tag dropdowns. Radix Select has no built-in
  // filtering, and publishers can have thousands of tags (wyofile: 13,302)
  // — scrolling to find one is unusable, so we filter client-side over the
  // capped list the endpoint returns.
  const [includeTagQuery, setIncludeTagQuery] = useState("");
  const [manualTagQuery, setManualTagQuery] = useState("");
  // Same for categories — smaller lists than tags, but still long enough
  // to scroll on a real publisher (wyofile: 116 categories).
  const [includeCatQuery, setIncludeCatQuery] = useState("");
  const [manualCatQuery, setManualCatQuery] = useState("");

  // Shared by both the tag and category pickers — matches on display name
  // or slug so "state of equality" and "state-of-equality" both work.
  const filterTerms = <T extends { name: string; slug: string }>(list: T[], q: string): T[] => {
    const needle = q.trim().toLowerCase();
    if (!needle) return list;
    return list.filter(t =>
      t.name.toLowerCase().includes(needle) || t.slug.toLowerCase().includes(needle)
    );
  };

  // Confirmation dialog for the "Disable everywhere" button (2026-09-16).
  // Bulk-untick is destructive-feeling — the customer loses their per-type
  // ticks in one click — so we gate it behind a modal. "Enable everywhere"
  // has no confirm because it's an obviously reversible additive action.
  const [disableAllOpen, setDisableAllOpen] = useState(false);

  // Tag fetch lives outside the mount effect so the debounced search
  // effect below can call it too. Guarded by a request token: with
  // debouncing a slow earlier response can still land after a faster
  // later one, which would show results for a query the user has moved
  // past.
  const tagReqRef = useRef(0);
  const fetchTags = async (search = "") => {
    const reqId = ++tagReqRef.current;
    try {
      setLoadingTags(true);
      const wpData = (window as any).INSTAREAD_DATA || {};
      const baseUrl = wpData.siteUrl ? wpData.siteUrl : '';
      const nonce = wpData.nonce || '';

      // Server-side search: the endpoint returns the 300 most-used tags
      // by default, so small tags (a curated series) are only reachable
      // by querying. Client-side filtering alone can't see them.
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const response = await fetch(`${baseUrl}/wp-json/instaread/v1/tags${qs}`, {
        headers: { 'X-WP-Nonce': nonce },
        credentials: 'include'
      });

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && reqId === tagReqRef.current) {
          // Endpoint already orders count-DESC; keep that order.
          setAvailableTags(data);
        }
      }
    } catch (err) {
      console.error("Failed to fetch tags", err);
    } finally {
      if (reqId === tagReqRef.current) setLoadingTags(false);
    }
  };

  // Load the default (most-used) tag list once on mount.
  useEffect(() => {
    if (!readOnly) fetchTags();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly]);

  // Debounced server-side search. 300ms is long enough that a normal
  // typist fires one request per word rather than one per keystroke,
  // short enough to still feel instant.
  const tagQuery = includeTagQuery || manualTagQuery;
  useEffect(() => {
    if (readOnly) return;
    const t = setTimeout(() => { fetchTags(tagQuery); }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tagQuery, readOnly]);

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoadingCategories(true);
        const wpData = (window as any).INSTAREAD_DATA || {};
        const baseUrl = wpData.siteUrl ? wpData.siteUrl : '';
        const nonce = wpData.nonce || '';

        const response = await fetch(`${baseUrl}/wp-json/instaread/v1/categories`, {
          headers: {
            'X-WP-Nonce': nonce
          },
          credentials: 'include'
        });

        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data)) {
            data.sort((a: any, b: any) => a.name.localeCompare(b.name));
            setAvailableCategories(data);
          }
        }
      } catch (err) {
        console.error("Failed to fetch categories", err);
      } finally {
        setLoadingCategories(false);
      }
    };

    if (!readOnly) {
      fetchCategories();
    }
  }, [readOnly]);

  // Update local state when formData changes
  useEffect(() => {
    if (formData.managePosts) {
      setSelectedOption(formData.managePosts.option);
      if (formData.managePosts.dateRange) {
        setDateFilterType(formData.managePosts.dateRange.filterType);
        setDateValue(parseDate(formData.managePosts.dateRange.date));
        setStartDate(parseDate(formData.managePosts.dateRange.startDate));
        setEndDate(parseDate(formData.managePosts.dateRange.endDate));
      }
      if (formData.managePosts.manualSlugs) {
        setManualPostSlugs(formData.managePosts.manualSlugs);
      }
      if (formData.managePosts.excludedUrls) {
        setExcludedUrls(formData.managePosts.excludedUrls);
      }
      if (formData.managePosts.includeSlugs) {
        setIncludeSlugs(formData.managePosts.includeSlugs);
      }
      if (formData.managePosts.includeTags) {
        setIncludeTags(formData.managePosts.includeTags);
      }
      if (formData.managePosts.manualTags) {
        setManualTags(formData.managePosts.manualTags);
      }
      if (formData.managePosts.includeUrls) {
        setIncludeUrls(formData.managePosts.includeUrls);
      }
      if (formData.managePosts.excludedPageClasses) {
        setExcludedPageClasses(formData.managePosts.excludedPageClasses);
      }
    }
  }, [formData.managePosts]);

  const updateFormData = (option: PlayerActivationOption, dateRange?: {
    filterType: DateFilterType;
    date?: string;
    startDate?: string;
    endDate?: string;
  }, slugs?: string[], urls?: string[], incSlugs?: string[], incUrls?: string[],
     mTags?: string[], incTags?: string[], pageClasses?: string[]) => {
    const data: {
      option: PlayerActivationOption;
      dateRange?: {
        filterType: DateFilterType;
        date?: string;
        startDate?: string;
        endDate?: string;
      };
      manualSlugs?: string[];
      manualTags?: string[];
      excludedUrls?: string[];
      includeSlugs?: string[];
      includeTags?: string[];
      includeUrls?: string[];
      excludedPageClasses?: string[];
    } = {
      option,
    };

    if (option === "enable_date_range" && dateRange) {
      data.dateRange = dateRange;
    }

    if (option === "manual") {
      // Always include both arrays if they exist, or use current state if passed undefined
      data.manualSlugs = slugs !== undefined ? slugs : manualPostSlugs;
      data.manualTags = mTags !== undefined ? mTags : manualTags;
      data.excludedUrls = urls !== undefined ? urls : excludedUrls;
      data.excludedPageClasses = pageClasses !== undefined ? pageClasses : excludedPageClasses;
    }

    if (option === "enable_specific") {
      data.includeSlugs = incSlugs !== undefined ? incSlugs : includeSlugs;
      data.includeTags = incTags !== undefined ? incTags : includeTags;
      data.includeUrls = incUrls !== undefined ? incUrls : includeUrls;
    }

    console.log('[ManagePosts] updateFormData sending to parent:', data);

    if (onChange) {
      onChange(data);
    }
  };

  const handleSubmit = () => {
    const data: {
      option: PlayerActivationOption;
      dateRange?: {
        filterType: DateFilterType;
        date?: string;
        startDate?: string;
        endDate?: string;
      };
    } = {
      option: selectedOption,
    };

    if (selectedOption === "enable_date_range") {
      if (dateFilterType === "between") {
        data.dateRange = {
          filterType: dateFilterType,
          startDate: startDate ? formatDate(startDate) : "",
          endDate: endDate ? formatDate(endDate) : "",
        };
      } else {
        data.dateRange = {
          filterType: dateFilterType,
          date: dateValue ? formatDate(dateValue) : "",
        };
      }
    }

    if (onSubmit) {
      onSubmit(data);
    } else {
      console.log("Manage Posts submission:", data);
    }
  };

  const handleManualRedirect = () => {
    // This would redirect to posts edit page
    // For now, just log it
    console.log("Redirecting to posts edit page for manual selection");
    // In a real implementation, you might use: window.location.href = '/wp-admin/edit.php';
  };



  const handleRemoveSlug = (slugToRemove: string) => {
    const newSlugs = manualPostSlugs.filter(slug => slug !== slugToRemove);
    setManualPostSlugs(newSlugs);
    updateFormData("manual", undefined, newSlugs, undefined);
  };

  const handleRemoveUrl = (urlToRemove: string) => {
    const newUrls = excludedUrls.filter(url => url !== urlToRemove);
    setExcludedUrls(newUrls);
    updateFormData("manual", undefined, undefined, newUrls);
  };

  const updatePageClasses = (next: string[]) => {
    setExcludedPageClasses(next);
    updateFormData("manual", undefined, undefined, undefined, undefined, undefined, undefined, undefined, next);
  };

  const handleRemoveIncludeSlug = (slugToRemove: string) => {
    const newSlugs = includeSlugs.filter(slug => slug !== slugToRemove);
    setIncludeSlugs(newSlugs);
    updateFormData("enable_specific", undefined, undefined, undefined, newSlugs, undefined);
  };

  // Tag handlers. updateFormData takes positional args — the two tag
  // params are LAST (…, mTags, incTags) so existing call sites keep working.
  const handleRemoveIncludeTag = (tagToRemove: string) => {
    const newTags = includeTags.filter(t => t !== tagToRemove);
    setIncludeTags(newTags);
    updateFormData("enable_specific", undefined, undefined, undefined, undefined, undefined, undefined, newTags);
  };

  const handleRemoveManualTag = (tagToRemove: string) => {
    const newTags = manualTags.filter(t => t !== tagToRemove);
    setManualTags(newTags);
    updateFormData("manual", undefined, undefined, undefined, undefined, undefined, newTags, undefined);
  };

  const handleRemoveIncludeUrl = (urlToRemove: string) => {
    const newUrls = includeUrls.filter(url => url !== urlToRemove);
    setIncludeUrls(newUrls);
    updateFormData("enable_specific", undefined, undefined, undefined, undefined, newUrls);
  };

  const formatDate = (date: Date): string => {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  // Adaptive label helper (2026-08-21). Builds a human-readable plural phrase
  // from the enabled_post_types map so the 4 radio-option labels read naturally
  // regardless of which content types the admin ticked. Examples:
  //   {post: true}                              → "Posts"
  //   {post: true, page: true}                  → "Posts and Pages"
  //   {post: true, page: true, product: true}   → "Posts, Pages, and Products"
  //   {page: true}                              → "Pages"
  // Falls back to "Content" when nothing is ticked (should never happen given
  // the toggleEnabled guardrail below, but safe).
  const enabledTypesPhrase = (() => {
    const map = formData.enabledPostTypes || { post: true };
    const available =
      formData.availablePostTypes && formData.availablePostTypes.length > 0
        ? formData.availablePostTypes
        : [
            { slug: "post", label: "Post" },
            { slug: "page", label: "Page" },
          ];
    // Preserve the availablePostTypes order (post first, page second, CPTs
    // after) so the phrase reads consistently across renders.
    const labels = available
      .filter((pt) => !!map[pt.slug])
      .map((pt) => {
        const l = pt.label || pt.slug;
        // Pluralize — WP labels are singular by convention. Trailing "s"
        // for most, "es" for words ending in s/x/z/ch/sh.
        return /(s|x|z|ch|sh)$/i.test(l) ? l + "es" : l + "s";
      });
    if (labels.length === 0) return "Content";
    if (labels.length === 1) return labels[0];
    if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
    // 3+ ticked types would produce an unwieldy Oxford-comma list
    // ("Posts, Pages, Blogs, Reviews, News, and Features") that overflows
    // the radio option label on narrow admin viewports. Collapse to a
    // generic phrase once we're past 2 — the checkbox table above already
    // shows exactly which types are enabled, so the radio doesn't need
    // to enumerate them a second time.
    return "Selected Content Types";
  })();

  // "Player is off" is now derived from the content-type map (see Option A
  // 2026-09-16). If every enabled_post_types value is false, the player
  // renders nowhere — that IS the customer's off state. No separate
  // showAudioComingSoon master toggle exists any more; both server-side
  // gates and admin visibility read from enabled_post_types.
  const enabledMapForBanner = formData.enabledPostTypes || { post: true };
  const nothingEnabled =
    Object.keys(enabledMapForBanner).length > 0 &&
    !Object.values(enabledMapForBanner).some(Boolean);

  return (
    <div className="bg-white border border-gray-200 rounded">
      {/* Header — renamed 2026-09-16 from "Manage Content" → "Content Coverage".
          "Manage Content" (the 2026-08-21 rename from the original "Manage Posts")
          conflated "audio on/off" with "which templates & posts" once we added
          Pages and CPTs. "Content Coverage" reads as one clear axis: what
          content the audio player covers, sitewide. Internal formData.managePosts
          key stays unchanged (breaking-change would ripple through Studio DTOs). */}
      <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900">Content Coverage</h2>
        {/* Status pill: mirrors "is the player anywhere right now?" — quick
            reassurance so the customer sees whether their current selection
            leaves the player On or Off across the site. */}
        <span
          className={
            (nothingEnabled
              ? "bg-gray-200 text-gray-600"
              : "bg-emerald-100 text-emerald-700") +
            " text-[10px] uppercase tracking-wide px-2 py-0.5 rounded font-semibold"
          }
          title={
            nothingEnabled
              ? "No content type is enabled — the audio player is off across your site."
              : "One or more content types are enabled — the audio player is showing."
          }
        >
          {nothingEnabled ? "Player Off" : "Player On"}
        </span>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* "Player Off" helper banner — only rendered when every content type
            is unticked. Guides the customer that this IS the intentional
            off state (no accidental broken-plugin appearance) and shows the
            fastest path back on. Kept out of the way once anything is ticked. */}
        {nothingEnabled && (
          <div className="mb-6 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-5 w-5 text-amber-600 shrink-0 mt-0.5"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M8.485 3.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 3.495ZM10 6a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 6Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                clipRule="evenodd"
              />
            </svg>
            <div className="flex-1 text-sm">
              <p className="font-medium text-amber-900">
                The audio player is currently off across your site.
              </p>
              <p className="text-amber-800 mt-0.5">
                No content type is enabled below, so no post or page will render the player.
                To turn it back on, tick at least one content type (Post is the most common
                starting point).
              </p>
            </div>
          </div>
        )}

        {/* Enable On Content Types (2026-08-21). Single-column checkbox
            table — one row per public post type discovered on the site.
            Ticked types get the player slot; unticked types skip injection
            entirely. Per-post opt-outs are handled by the existing "Disable
            On Specific Posts" radio below (admin-side URL/category exclusion
            list). Home pages (WP is_front_page / is_home) are ALWAYS
            excluded regardless of these ticks — enforced server-side in
            player-injector.php. */}
        {(() => {
          const available =
            formData.availablePostTypes && formData.availablePostTypes.length > 0
              ? formData.availablePostTypes
              : [
                  { slug: "post", label: "Post", isSystem: false },
                  { slug: "page", label: "Page", isSystem: false },
                ];
          const enabledMap = formData.enabledPostTypes || { post: true };
          const toggleEnabled = (slug: string, on: boolean) => {
            if (readOnly) return;
            const next = { ...enabledMap, [slug]: on };
            // Guardrail removed 2026-09-16 (Option A). Unchecking every type
            // is now the customer's off-switch — the whole page renders a
            // "Player Off" banner + pill, and the server-side injector's
            // enabled_post_types gate returns no player anywhere. Previously
            // we force-re-enabled `post` when the map went empty; that
            // silently overrode the customer's intent and left them without
            // an off-state affordance (Jon at Reverse Wine Snob 2026-09-16).
            if (onEnabledPostTypesChange) onEnabledPostTypesChange(next);
          };

          // Three-tier grouping so a site with 20+ CPTs (Elementor +
          // ElementsKit + WooCommerce + custom CPTs) doesn't dump a wall
          // of checkboxes on the customer:
          //   PRIMARY:   post, page, and any CPT already enabled — always
          //              visible so the customer sees exactly what's
          //              currently on and can turn things off.
          //   MORE:      unticked article-shaped CPTs (isSystem=false).
          //              Hidden behind a "Show more content types" toggle.
          //   ADVANCED:  system / builder / template CPTs (isSystem=true).
          //              Hidden behind a separate "Show advanced content
          //              types" toggle with a warning — customer CAN
          //              enable one if they insist, but they have to opt
          //              in to see the list.
          const primary = available.filter(
            (pt) => pt.slug === "post" || pt.slug === "page" || !!enabledMap[pt.slug]
          );
          const moreTypes = available.filter(
            (pt) =>
              !primary.some((p) => p.slug === pt.slug) && !pt.isSystem
          );
          const advancedTypes = available.filter(
            (pt) =>
              !primary.some((p) => p.slug === pt.slug) && !!pt.isSystem
          );

          const renderRow = (pt: { slug: string; label: string; isSystem?: boolean }, isLast: boolean) => (
            <div
              key={pt.slug}
              className={
                "grid grid-cols-[1fr_140px] items-center gap-4 px-4 py-3 text-sm text-gray-800 " +
                (!isLast ? "border-b border-gray-100 " : "")
              }
            >
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium capitalize">{pt.label}</span>
                  {pt.slug === "post" && (
                    <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-semibold">
                      Recommended
                    </span>
                  )}
                  {pt.isSystem && (
                    <span
                      className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-semibold"
                      title="This is a template, layout, or framework content type. Enabling it will likely inject the player into UI fragments, not articles."
                    >
                      System
                    </span>
                  )}
                </div>
                {pt.slug === "page" && (
                  <span className="text-xs text-gray-500 leading-snug">
                    Home page and blog archives are always excluded.
                  </span>
                )}
                {pt.isSystem && (
                  <span className="text-xs text-gray-500 leading-snug">
                    Framework / template content — enable only if you know this holds article-like content.
                  </span>
                )}
              </div>
              <div className="flex justify-center">
                <input
                  type="checkbox"
                  checked={!!enabledMap[pt.slug]}
                  disabled={readOnly}
                  onChange={(e) => toggleEnabled(pt.slug, e.target.checked)}
                  className={
                    "h-4 w-4 rounded " +
                    (readOnly ? "cursor-default" : "cursor-pointer")
                  }
                  aria-label={`Enable player on ${pt.label}`}
                />
              </div>
            </div>
          );

          // Bulk-action helpers (2026-09-16). Given many customers have 5–10
          // CPTs registered, a per-checkbox off/on click loop is friction.
          // These two buttons collapse the loop into one action. "Enable
          // everywhere" fires without confirmation because it is additive
          // and instantly reversible per-row. "Disable everywhere" opens a
          // confirm dialog because it is a whole-site off state.
          const anyEnabled = Object.values(enabledMap).some(Boolean);
          const allEnabled =
            available.length > 0 &&
            available.every((pt) => enabledMap[pt.slug] === true);
          const applyEnableAll = () => {
            if (readOnly) return;
            const next: Record<string, boolean> = { ...enabledMap };
            available.forEach((pt) => { next[pt.slug] = true; });
            if (onEnabledPostTypesChange) onEnabledPostTypesChange(next);
          };
          const applyDisableAll = () => {
            if (readOnly) return;
            const next: Record<string, boolean> = { ...enabledMap };
            Object.keys(next).forEach((k) => { next[k] = false; });
            available.forEach((pt) => { next[pt.slug] = false; });
            if (onEnabledPostTypesChange) onEnabledPostTypesChange(next);
          };

          return (
            <div className="mb-8 pb-8 border-b border-gray-200">
              <h3 className="text-base font-semibold text-gray-900 leading-6 mb-2">
                Enable On Content Types
              </h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Choose which content types receive the audio player. To skip
                individual items, use the "Disable On Specific Posts" option
                below to add categories or URLs.
              </p>

              {/* Confirm dialog for the destructive bulk-untick action. Not a
                  UI-library modal because ManagePosts is used both inside and
                  outside the Instaread admin shell — a self-contained overlay
                  keeps the component drop-in wherever it's mounted. */}
              {disableAllOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
                  <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
                    <h4 className="text-base font-semibold text-gray-900 mb-2">
                      Turn the audio player off?
                    </h4>
                    <p className="text-sm text-gray-600 mb-6">
                      This will untick every content type and stop the audio player from
                      rendering on any post or page across your entire site. You can turn
                      it back on any time by ticking one or more content types.
                    </p>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setDisableAllOpen(false)}
                        className="cursor-pointer px-4 py-2 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          applyDisableAll();
                          setDisableAllOpen(false);
                        }}
                        className="cursor-pointer px-4 py-2 text-sm font-medium rounded-md bg-rose-600 text-white hover:bg-rose-700"
                      >
                        Yes, turn player off
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Primary group — always visible. Includes post, page, and
                  anything currently enabled so unticking is always one
                  click away without expanding a group. */}
              <div className="mt-6 rounded-md border border-gray-200 overflow-hidden">
                <div className="grid grid-cols-[1fr_140px] items-center gap-4 px-4 py-3 bg-gray-100 border-b border-gray-200 text-[11px] uppercase tracking-wider font-semibold text-gray-600">
                  <span>Content Type</span>
                  <span className="text-center">Enabled</span>
                </div>
                {primary.map((pt, idx) => renderRow(pt, idx === primary.length - 1))}
              </div>

              {/* Bulk-action row — sits directly UNDER the content-type
                  table so it reads as a shortcut FOR the list above.
                  Button + one-line helper on the same row keeps vertical
                  space tight; either row is hidden when its action would
                  be a no-op. */}
              {(!allEnabled || anyEnabled) && (
                <div className="mt-3 flex flex-col gap-2">
                  {!allEnabled && (
                    <div className="flex items-center gap-3 flex-wrap">
                      <button
                        type="button"
                        onClick={applyEnableAll}
                        disabled={readOnly}
                        className="cursor-pointer text-xs font-medium px-3 py-1.5 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        Tick all content types
                      </button>
                      <span className="text-xs text-gray-500">
                        Turns the player on for every content type in the list above.
                      </span>
                    </div>
                  )}
                  {anyEnabled && (
                    <div className="flex items-center gap-3 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setDisableAllOpen(true)}
                        disabled={readOnly}
                        className="cursor-pointer text-xs font-medium px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        Turn player off site-wide
                      </button>
                      <span className="text-xs text-gray-500">
                        Unticks everything so the player stops showing. You can re-tick any time.
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* "Show more" — unticked article-shaped CPTs. Hidden by
                  default because a fresh site with 10+ CPTs would look
                  overwhelming; customer opens it when they actually want
                  to enable one. */}
              {moreTypes.length > 0 && (
                <details className="mt-4 group">
                  <summary className="cursor-pointer text-sm font-medium text-blue-700 hover:text-blue-900 select-none list-none flex items-center gap-1.5">
                    <span className="transition-transform group-open:rotate-90">▸</span>
                    <span>Show more content types ({moreTypes.length})</span>
                  </summary>
                  <div className="mt-3 rounded-md border border-gray-200 overflow-hidden">
                    {moreTypes.map((pt, idx) => renderRow(pt, idx === moreTypes.length - 1))}
                  </div>
                </details>
              )}

              {/* Advanced — system / builder / template CPTs. Separate
                  group so accidentally ticking `elementor_library` (which
                  would inject the player into every template chunk) needs
                  two intentional clicks. */}
              {advancedTypes.length > 0 && (
                <details className="mt-3 group">
                  <summary className="cursor-pointer text-sm font-medium text-gray-600 hover:text-gray-800 select-none list-none flex items-center gap-1.5">
                    <span className="transition-transform group-open:rotate-90">▸</span>
                    <span>Show advanced / system content types ({advancedTypes.length})</span>
                  </summary>
                  <p className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2 leading-snug">
                    These are template, layout, or framework content types
                    (e.g. Elementor library, block templates, WooCommerce
                    orders). Enabling one will inject the player into
                    non-article content. Only turn on if you're certain
                    this content type holds real articles on your site.
                  </p>
                  <div className="mt-3 rounded-md border border-gray-200 overflow-hidden">
                    {advancedTypes.map((pt, idx) => renderRow(pt, idx === advancedTypes.length - 1))}
                  </div>
                </details>
              )}
            </div>
          );
        })()}

        <RadioGroup
          value={selectedOption}
          onValueChange={(value: PlayerActivationOption) => {
            const option = value as PlayerActivationOption;
            setSelectedOption(option);
            if (option === "enable_date_range") {
              updateFormData(option, {
                filterType: dateFilterType,
                date: dateValue ? formatDate(dateValue) : undefined,
                startDate: startDate ? formatDate(startDate) : undefined,
                endDate: endDate ? formatDate(endDate) : undefined,
              });
            } else if (option === "manual") {
              updateFormData(option, undefined, manualPostSlugs);
            } else if (option === "enable_specific") {
              updateFormData(option, undefined, undefined, undefined, includeSlugs, includeUrls);
            } else {
              updateFormData(option);
            }
          }}
          disabled={readOnly}
          className="space-y-6"
        >
          {/* Option 1: Enable On All Posts */}
          <div className="flex items-start gap-4">
            <RadioGroupItem
              value="enable_all"
              id="enable_all"
              className="mt-1"
            />
            <div className="flex-1">
              <label
                htmlFor="enable_all"
                className="block text-base font-medium text-gray-900 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span>Enable On All {enabledTypesPhrase}</span>
                  <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded font-medium">
                    Recommended
                  </span>
                </div>
              </label>
              <p className="text-sm text-gray-600 mt-1">
                Enable Instaread Audio Player On All {enabledTypesPhrase}
              </p>
            </div>
          </div>

          {/* Option 2: Enable On All Posts Published */}
          <div className="flex items-start gap-4">
            <RadioGroupItem
              value="enable_date_range"
              id="enable_date_range"
              className="mt-1"
            />
            <div className="flex-1 flex items-start justify-between gap-4">
              <div className="flex-1">
                <label
                  htmlFor="enable_date_range"
                  className="block text-base font-medium text-gray-900 cursor-pointer"
                >
                  Enable On All {enabledTypesPhrase} Published
                </label>
                <p className="text-sm text-gray-600 mt-1">
                  Enable Instaread Audio Player On All {enabledTypesPhrase} For Selected Date Range
                </p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <Select
                  value={dateFilterType}
                  onValueChange={(value) => {
                    const newFilterType = value as DateFilterType;
                    setDateFilterType(newFilterType);
                    if (selectedOption === "enable_date_range") {
                      updateFormData("enable_date_range", {
                        filterType: newFilterType,
                        date: dateValue ? formatDate(dateValue) : undefined,
                        startDate: startDate ? formatDate(startDate) : undefined,
                        endDate: endDate ? formatDate(endDate) : undefined,
                      });
                    }
                  }}
                  disabled={readOnly}
                >
                  <SelectTrigger className="w-32 h-[50px]">
                    <SelectValue placeholder="After" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="after">After</SelectItem>
                    <SelectItem value="before">Before</SelectItem>
                    <SelectItem value="between">Between</SelectItem>
                  </SelectContent>
                </Select>
                {dateFilterType === "between" ? (
                  <>
                    <div className="relative">
                      <DatePicker
                        selected={startDate}
                        onChange={(date) => {
                          setStartDate(date);
                          if (selectedOption === "enable_date_range" && date) {
                            updateFormData("enable_date_range", {
                              filterType: dateFilterType,
                              startDate: formatDate(date),
                              endDate: endDate ? formatDate(endDate) : undefined,
                            });
                          }
                        }}
                        disabled={readOnly}
                        dateFormat="dd/MM/yyyy"
                        placeholderText="dd/mm/yyyy"
                        className="w-40 h-[50px] px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                        wrapperClassName="w-40"
                      />
                    </div>
                    <span className="text-gray-500">and</span>
                    <div className="relative">
                      <DatePicker
                        selected={endDate}
                        onChange={(date) => {
                          setEndDate(date);
                          if (selectedOption === "enable_date_range" && date) {
                            updateFormData("enable_date_range", {
                              filterType: dateFilterType,
                              startDate: startDate ? formatDate(startDate) : undefined,
                              endDate: formatDate(date),
                            });
                          }
                        }}
                        disabled={readOnly}
                        dateFormat="dd/MM/yyyy"
                        placeholderText="dd/mm/yyyy"
                        className="w-40 h-[50px] px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                        wrapperClassName="w-40"
                        minDate={startDate || undefined}
                      />
                    </div>
                  </>
                ) : (
                  <div className="relative">
                    <DatePicker
                      selected={dateValue}
                      onChange={(date) => {
                        setDateValue(date);
                        if (selectedOption === "enable_date_range" && date) {
                          updateFormData("enable_date_range", {
                            filterType: dateFilterType,
                            date: formatDate(date),
                          });
                        }
                      }}
                      disabled={readOnly}
                      dateFormat="dd/MM/yyyy"
                      placeholderText="dd/mm/yyyy"
                      className="w-40 h-[50px] px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                      wrapperClassName="w-40"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Option 3: Enable On Specific Posts (Whitelist) */}
          <div className="flex items-start gap-4">
            <RadioGroupItem
              value="enable_specific"
              id="enable_specific"
              className="mt-1"
            />
            <div className="flex-1">
              <label
                htmlFor="enable_specific"
                className="block text-base font-medium text-gray-900 cursor-pointer"
              >
                Enable On Specific {enabledTypesPhrase}
              </label>
              <p className="text-sm text-gray-600 mt-1">
                Enable Instaread Audio Player ONLY on {enabledTypesPhrase.toLowerCase()} in these categories or URLs.
              </p>

              {/* Show input fields when enable_specific option is selected */}
              {selectedOption === "enable_specific" && !readOnly && (
                <div className="mt-6 space-y-6">

                  <p className="text-xs text-gray-600 italic">
                    Add at least one category or specific URL below. Sections are combined — a post that matches any selected category OR any listed URL will have the player enabled.
                  </p>

                  {/* SECTION 1: INCLUDE CATEGORIES */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-700">1. Include Categories</h3>

                    {/* Chips display for Categories */}
                    {includeSlugs.length > 0 && (
                      <div className="flex flex-wrap gap-2 p-3 bg-gray-50 border border-gray-200 rounded-md">
                        {includeSlugs.map((slug, index) => (
                          <div
                            key={index}
                            className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm font-medium border border-blue-200"
                          >
                            <span>Category: "{availableCategories.find(c => c.slug === slug)?.name || slug}"</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveIncludeSlug(slug)}
                              className="hover:text-blue-900"
                              title="Remove"
                            >
                              <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
                                <circle cx="6" cy="6" r="6" fill="currentColor" opacity="0.2" />
                                <path d="M8 4L4 8M4 4L8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <Select
                        disabled={loadingCategories}
                        onOpenChange={(open) => { if (!open) setIncludeCatQuery(""); }}
                        onValueChange={(slug) => {
                          if (slug && !includeSlugs.includes(slug)) {
                            const newSlugs = [...includeSlugs, slug];
                            setIncludeSlugs(newSlugs);
                            updateFormData("enable_specific", undefined, undefined, undefined, newSlugs, undefined);
                          }
                          setIncludeCatQuery("");
                        }}
                      >
                        <SelectTrigger className="w-full h-[50px]">
                          <SelectValue placeholder={loadingCategories ? "Loading categories..." : "Select a category to include"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-[260px]">
                          <div className="sticky top-0 z-10 bg-white p-2 border-b border-gray-100">
                            <Input
                              autoFocus
                              value={includeCatQuery}
                              placeholder="Search categories…"
                              onChange={(e) => setIncludeCatQuery(e.target.value)}
                              onKeyDown={(e) => e.stopPropagation()}
                              className="h-8 text-sm"
                            />
                          </div>
                          {(() => {
                            const shown = filterTerms(availableCategories, includeCatQuery);
                            if (shown.length === 0) {
                              return (
                                <div className="p-2 text-sm text-gray-500 text-center">
                                  {loadingCategories ? "Loading..." : (availableCategories.length === 0 ? "No categories found" : "No categories match that search")}
                                </div>
                              );
                            }
                            return shown.map(cat => (
                              <SelectItem key={cat.id} value={cat.slug} disabled={includeSlugs.includes(cat.slug)}>
                                {cat.name}
                              </SelectItem>
                            ));
                          })()}
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-xs text-gray-500">
                      • Pick one or more categories. Every post in the selected categories will have the player enabled. Leave empty if you only want to target categories, tags or URLs below.
                    </p>
                  </div>

                  <div className="border-t border-gray-200 my-4"></div>

                  {/* SECTION 2: INCLUDE TAGS */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-700">2. Include Tags</h3>

                    {includeTags.length > 0 && (
                      <div className="flex flex-wrap gap-2 p-3 bg-gray-50 border border-gray-200 rounded-md">
                        {includeTags.map((tag, index) => (
                          <div
                            key={index}
                            className="inline-flex items-center gap-2 px-3 py-1 bg-purple-50 text-purple-700 rounded-full text-sm font-medium border border-purple-200"
                          >
                            <span>Tag: "{availableTags.find(t => t.slug === tag)?.name || tag}"</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveIncludeTag(tag)}
                              className="hover:text-purple-900"
                              title="Remove"
                            >
                              <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
                                <circle cx="6" cy="6" r="6" fill="currentColor" opacity="0.2" />
                                <path d="M8 4L4 8M4 4L8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <Select
                        disabled={loadingTags}
                        onOpenChange={(open) => { if (!open) setIncludeTagQuery(""); }}
                        onValueChange={(tag) => {
                          if (tag && !includeTags.includes(tag)) {
                            const newTags = [...includeTags, tag];
                            setIncludeTags(newTags);
                            updateFormData("enable_specific", undefined, undefined, undefined, undefined, undefined, undefined, newTags);
                          }
                          setIncludeTagQuery("");
                        }}
                      >
                        <SelectTrigger className="w-full h-[50px]">
                          <SelectValue placeholder={loadingTags ? "Loading tags..." : "Select a tag to include"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-[260px]">
                          <div className="sticky top-0 z-10 bg-white p-2 border-b border-gray-100">
                            <Input
                              autoFocus
                              value={includeTagQuery}
                              placeholder="Search tags…"
                              onChange={(e) => setIncludeTagQuery(e.target.value)}
                              onKeyDown={(e) => e.stopPropagation()}
                              className="h-8 text-sm"
                            />
                          </div>
                          {(() => {
                            const shown = availableTags; // server-filtered via ?search=
                            if (shown.length === 0) {
                              return (
                                <div className="p-2 text-sm text-gray-500 text-center">
                                  {loadingTags ? "Searching…" : "No tags match that search"}
                                </div>
                              );
                            }
                            return shown.map(tag => (
                              <SelectItem key={tag.id} value={tag.slug} disabled={includeTags.includes(tag.slug)}>
                                {tag.name}{typeof tag.count === "number" ? ` (${tag.count})` : ""}
                              </SelectItem>
                            ));
                          })()}
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-xs text-gray-500">
                      • Tags are separate from categories. Use this when a series spans several categories — every post carrying a selected tag gets the player. Most-used tags are listed first.
                    </p>
                  </div>

                  <div className="border-t border-gray-200 my-4"></div>

                  {/* SECTION 3: INCLUDE URLS */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-700">3. Include Specific URLs</h3>

                    {/* Chips display for URLs */}
                    {includeUrls.length > 0 && (
                      <div className="flex flex-wrap gap-2 p-3 bg-gray-50 border border-gray-200 rounded-md">
                        {includeUrls.map((url, index) => (
                          <div
                            key={index}
                            className="inline-flex items-center gap-2 px-3 py-1 bg-green-50 text-green-700 rounded-full text-sm font-medium border border-green-200"
                          >
                            <span className="truncate max-w-[200px]">{url}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveIncludeUrl(url)}
                              className="hover:text-green-900"
                              title="Remove"
                            >
                              <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
                                <circle cx="6" cy="6" r="6" fill="currentColor" opacity="0.2" />
                                <path d="M8 4L4 8M4 4L8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <Input
                        type="text"
                        value={includeUrlInputValue}
                        onChange={(e) => setIncludeUrlInputValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && includeUrlInputValue.trim()) {
                            e.preventDefault();
                            const url = includeUrlInputValue.trim();
                            if (url && !includeUrls.includes(url)) {
                              const newUrls = [...includeUrls, url];
                              setIncludeUrls(newUrls);
                              updateFormData("enable_specific", undefined, undefined, undefined, undefined, newUrls);
                            }
                            setIncludeUrlInputValue("");
                          }
                        }}
                        placeholder="Type Full URL (e.g. https://mysite.com/page/)"
                        className="w-full h-[50px] px-4 border border-gray-300 rounded-md"
                      />
                    </div>
                    <p className="text-xs text-gray-500">
                      • Enter one URL per line (press Enter after each). Useful when the posts you want are scattered across many categories, or when a specific post has no category at all.
                    </p>
                  </div>

                </div>
              )}
            </div>
          </div>

          {/* Option 4: Disable On Specific Posts (Blacklist) */}
          <div className="flex items-start gap-4">
            <RadioGroupItem
              value="manual"
              id="manual"
              className="mt-1"
            />
            <div className="flex-1">
              <label
                htmlFor="manual"
                className="block text-base font-medium text-gray-900 cursor-pointer"
              >
                Disable On Specific {enabledTypesPhrase}
              </label>
              <p className="text-sm text-gray-600 mt-1">
                Enable Instaread Audio Player everywhere EXCEPT these specific {enabledTypesPhrase.toLowerCase()}.
              </p>

              {/* Show input fields when manual option is selected */}
              {selectedOption === "manual" && !readOnly && (
                <div className="mt-6 space-y-6">

                  <p className="text-xs text-gray-600 italic">
                    Add at least one category or specific URL below. Sections are combined — a post that matches any selected category OR any listed URL will have the player disabled.
                  </p>

                  {/* SECTION 1: EXCLUDE CATEGORIES */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-700">1. Exclude Categories</h3>

                    {/* Chips display for Categories */}
                    {manualPostSlugs.length > 0 && (
                      <div className="flex flex-wrap gap-2 p-3 bg-gray-50 border border-gray-200 rounded-md">
                        {manualPostSlugs.map((slug, index) => (
                          <div
                            key={index}
                            className="inline-flex items-center gap-2 px-3 py-1 bg-orange-50 text-orange-700 rounded-full text-sm font-medium border border-orange-200"
                          >
                            <span>Category: "{availableCategories.find(c => c.slug === slug)?.name || slug}"</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSlug(slug)}
                              className="hover:text-orange-900"
                              title="Remove"
                            >
                              <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
                                <circle cx="6" cy="6" r="6" fill="currentColor" opacity="0.2" />
                                <path d="M8 4L4 8M4 4L8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <Select
                        disabled={loadingCategories}
                        onOpenChange={(open) => { if (!open) setManualCatQuery(""); }}
                        onValueChange={(slug) => {
                          if (slug && !manualPostSlugs.includes(slug)) {
                            const newSlugs = [...manualPostSlugs, slug];
                            setManualPostSlugs(newSlugs);
                            updateFormData("manual", undefined, newSlugs, undefined);
                          }
                          setManualCatQuery("");
                        }}
                      >
                        <SelectTrigger className="w-full h-[50px]">
                          <SelectValue placeholder={loadingCategories ? "Loading categories..." : "Select a category to exclude"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-[260px]">
                          <div className="sticky top-0 z-10 bg-white p-2 border-b border-gray-100">
                            <Input
                              autoFocus
                              value={manualCatQuery}
                              placeholder="Search categories…"
                              onChange={(e) => setManualCatQuery(e.target.value)}
                              onKeyDown={(e) => e.stopPropagation()}
                              className="h-8 text-sm"
                            />
                          </div>
                          {(() => {
                            const shown = filterTerms(availableCategories, manualCatQuery);
                            if (shown.length === 0) {
                              return (
                                <div className="p-2 text-sm text-gray-500 text-center">
                                  {loadingCategories ? "Loading..." : (availableCategories.length === 0 ? "No categories found" : "No categories match that search")}
                                </div>
                              );
                            }
                            return shown.map(cat => (
                              <SelectItem key={cat.id} value={cat.slug} disabled={manualPostSlugs.includes(cat.slug)}>
                                {cat.name}
                              </SelectItem>
                            ));
                          })()}
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-xs text-gray-500">
                      • Pick one or more categories. Every post in the selected categories will have the player disabled. Leave empty if you only want to target tags or individual URLs below.
                    </p>
                  </div>

                  <div className="border-t border-gray-200 my-4"></div>

                  {/* SECTION 2: EXCLUDE TAGS */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-700">2. Exclude Tags</h3>

                    {manualTags.length > 0 && (
                      <div className="flex flex-wrap gap-2 p-3 bg-gray-50 border border-gray-200 rounded-md">
                        {manualTags.map((tag, index) => (
                          <div
                            key={index}
                            className="inline-flex items-center gap-2 px-3 py-1 bg-purple-50 text-purple-700 rounded-full text-sm font-medium border border-purple-200"
                          >
                            <span>Tag: "{availableTags.find(t => t.slug === tag)?.name || tag}"</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveManualTag(tag)}
                              className="hover:text-purple-900"
                              title="Remove"
                            >
                              <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
                                <circle cx="6" cy="6" r="6" fill="currentColor" opacity="0.2" />
                                <path d="M8 4L4 8M4 4L8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <Select
                        disabled={loadingTags}
                        onOpenChange={(open) => { if (!open) setManualTagQuery(""); }}
                        onValueChange={(tag) => {
                          if (tag && !manualTags.includes(tag)) {
                            const newTags = [...manualTags, tag];
                            setManualTags(newTags);
                            updateFormData("manual", undefined, undefined, undefined, undefined, undefined, newTags, undefined);
                          }
                          setManualTagQuery("");
                        }}
                      >
                        <SelectTrigger className="w-full h-[50px]">
                          <SelectValue placeholder={loadingTags ? "Loading tags..." : "Select a tag to exclude"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-[260px]">
                          <div className="sticky top-0 z-10 bg-white p-2 border-b border-gray-100">
                            <Input
                              autoFocus
                              value={manualTagQuery}
                              placeholder="Search tags…"
                              onChange={(e) => setManualTagQuery(e.target.value)}
                              onKeyDown={(e) => e.stopPropagation()}
                              className="h-8 text-sm"
                            />
                          </div>
                          {(() => {
                            const shown = availableTags; // server-filtered via ?search=
                            if (shown.length === 0) {
                              return (
                                <div className="p-2 text-sm text-gray-500 text-center">
                                  {loadingTags ? "Searching…" : "No tags match that search"}
                                </div>
                              );
                            }
                            return shown.map(tag => (
                              <SelectItem key={tag.id} value={tag.slug} disabled={manualTags.includes(tag.slug)}>
                                {tag.name}{typeof tag.count === "number" ? ` (${tag.count})` : ""}
                              </SelectItem>
                            ));
                          })()}
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-xs text-gray-500">
                      • Tags are separate from categories. Every post carrying a selected tag will have the player disabled. Most-used tags are listed first.
                    </p>
                  </div>

                  <div className="border-t border-gray-200 my-4"></div>

                  {/* SECTION 3: EXCLUDE URLS */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-700">3. Exclude Specific URLs</h3>

                    {/* Chips display for URLs */}
                    {excludedUrls.length > 0 && (
                      <div className="flex flex-wrap gap-2 p-3 bg-gray-50 border border-gray-200 rounded-md">
                        {excludedUrls.map((url, index) => (
                          <div
                            key={index}
                            className="inline-flex items-center gap-2 px-3 py-1 bg-red-50 text-red-700 rounded-full text-sm font-medium border border-red-200"
                          >
                            <span className="truncate max-w-[200px]">{url}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveUrl(url)}
                              className="hover:text-red-900"
                              title="Remove"
                            >
                              <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
                                <circle cx="6" cy="6" r="6" fill="currentColor" opacity="0.2" />
                                <path d="M8 4L4 8M4 4L8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <Input
                        type="text"
                        value={urlInputValue}
                        onChange={(e) => setUrlInputValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && urlInputValue.trim()) {
                            e.preventDefault();
                            const url = urlInputValue.trim();
                            // Simple validation? Or just accept as is?
                            // Let's accept as is but maybe warn if it doesn't look like a URL?
                            // For now, accept and trim.
                            if (url && !excludedUrls.includes(url)) {
                              const newUrls = [...excludedUrls, url];
                              setExcludedUrls(newUrls);
                              updateFormData("manual", undefined, undefined, newUrls);
                            }
                            setUrlInputValue("");
                          }
                        }}
                        placeholder="Type Full URL (e.g. https://mysite.com/page/)"
                        className="w-full h-[50px] px-4 border border-gray-300 rounded-md"
                      />
                    </div>
                    <p className="text-xs text-gray-500">
                      • Enter one URL per line (press Enter after each). Useful when the posts you want silenced are scattered across many categories, or when a specific post has no category at all.
                    </p>
                  </div>

                  <div className="border-t border-gray-200 my-4"></div>

                  {/* SECTION 4: EXCLUDE PAGE CLASSES */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-700">4. Exclude Page Classes</h3>

                    {/* Chips display for page classes */}
                    {excludedPageClasses.length > 0 && (
                      <div className="flex flex-wrap gap-2 p-3 bg-gray-50 border border-gray-200 rounded-md">
                        {excludedPageClasses.map((cls) => (
                          <div
                            key={cls}
                            className="inline-flex items-center gap-2 px-3 py-1 bg-red-50 text-red-700 rounded-full text-sm font-medium border border-red-200"
                          >
                            <span className="truncate max-w-[200px]">{cls}</span>
                            <button
                              type="button"
                              onClick={() => updatePageClasses(excludedPageClasses.filter((c) => c !== cls))}
                              className="hover:text-red-900"
                              title="Remove"
                            >
                              <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
                                <circle cx="6" cy="6" r="6" fill="currentColor" opacity="0.2" />
                                <path d="M8 4L4 8M4 4L8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <Input
                        type="text"
                        value={pageClassInputValue}
                        onChange={(e) => setPageClassInputValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && pageClassInputValue.trim()) {
                            e.preventDefault();
                            const cls = pageClassInputValue.trim().replace(/^\./, "");
                            if (cls && !excludedPageClasses.includes(cls)) {
                              updatePageClasses([...excludedPageClasses, cls]);
                            }
                            setPageClassInputValue("");
                          }
                        }}
                        placeholder="Type a page class (e.g. page-parent)"
                        className="w-full h-[50px] px-4 border border-gray-300 rounded-md"
                      />
                    </div>
                    <p className="text-xs text-gray-500">
                      • Enter one class per line (press Enter after each). Uses the classes on the page's &lt;body&gt; tag, such as page-parent (pages that have sub-pages) or a page-template-… class. Useful for pages, which have no categories or tags.
                    </p>
                  </div>

                </div>
              )}
            </div>
          </div>


        </RadioGroup>

        {/* Submit Button - Only show if onSubmit is provided (for standalone use) */}
        {
          onSubmit && !readOnly && (
            <div className="flex justify-end mt-8">
              <Button
                onClick={handleSubmit}
                className="text-white font-semibold shadow-md hover:shadow-lg px-8 py-2 rounded-[30px]"
                style={{
                  background: 'linear-gradient(94.24deg, #0085E6 -3.4%, #0077CD 100.54%)',
                }}
              >
                Submit
              </Button>
            </div>
          )
        }
      </div >
    </div >
  );
}
