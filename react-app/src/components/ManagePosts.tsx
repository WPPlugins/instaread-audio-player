import { useState, useEffect } from "react";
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
    excludedUrls?: string[];
    includeSlugs?: string[];
    includeUrls?: string[];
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
    excludedUrls?: string[];
    includeSlugs?: string[];
    includeUrls?: string[];
  }) => void;
  readOnly?: boolean;
}

export default function ManagePosts({ formData, onChange, onSubmit, readOnly = false }: ManagePostsProps) {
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
  const [manualInputValue, setManualInputValue] = useState<string>("");

  // Excluded URLs state
  const [excludedUrls, setExcludedUrls] = useState<string[]>(managePostsData.excludedUrls || []);
  const [urlInputValue, setUrlInputValue] = useState<string>("");

  // Include list state — for the "enable_specific" whitelist mode. Kept
  // separate from manualSlugs/excludedUrls so a customer who toggles between
  // whitelist and blacklist modes doesn't lose either configuration.
  const [includeSlugs, setIncludeSlugs] = useState<string[]>(managePostsData.includeSlugs || []);
  const [includeUrls, setIncludeUrls] = useState<string[]>(managePostsData.includeUrls || []);
  const [includeUrlInputValue, setIncludeUrlInputValue] = useState<string>("");

  // Categories state
  const [availableCategories, setAvailableCategories] = useState<{ id: number, name: string, slug: string }[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);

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
      if (formData.managePosts.includeUrls) {
        setIncludeUrls(formData.managePosts.includeUrls);
      }
    }
  }, [formData.managePosts]);

  const updateFormData = (option: PlayerActivationOption, dateRange?: {
    filterType: DateFilterType;
    date?: string;
    startDate?: string;
    endDate?: string;
  }, slugs?: string[], urls?: string[], incSlugs?: string[], incUrls?: string[]) => {
    const data: {
      option: PlayerActivationOption;
      dateRange?: {
        filterType: DateFilterType;
        date?: string;
        startDate?: string;
        endDate?: string;
      };
      manualSlugs?: string[];
      excludedUrls?: string[];
      includeSlugs?: string[];
      includeUrls?: string[];
    } = {
      option,
    };

    if (option === "enable_date_range" && dateRange) {
      data.dateRange = dateRange;
    }

    if (option === "manual") {
      // Always include both arrays if they exist, or use current state if passed undefined
      data.manualSlugs = slugs !== undefined ? slugs : manualPostSlugs;
      data.excludedUrls = urls !== undefined ? urls : excludedUrls;
    }

    if (option === "enable_specific") {
      data.includeSlugs = incSlugs !== undefined ? incSlugs : includeSlugs;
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

  const handleRemoveIncludeSlug = (slugToRemove: string) => {
    const newSlugs = includeSlugs.filter(slug => slug !== slugToRemove);
    setIncludeSlugs(newSlugs);
    updateFormData("enable_specific", undefined, undefined, undefined, newSlugs, undefined);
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

  return (
    <div className="bg-white border border-gray-200 rounded">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
        <h2 className="text-sm font-semibold text-gray-900">Manage Posts</h2>
      </div>

      {/* Content */}
      <div className="p-6">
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
                  <span>Enable On All Posts</span>
                  <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded font-medium">
                    Recommended
                  </span>
                </div>
              </label>
              <p className="text-sm text-gray-600 mt-1">
                Enable Instaread Audio Player On All Posts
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
                  Enable On All Posts Published
                </label>
                <p className="text-sm text-gray-600 mt-1">
                  Enable Instaread Audio Player On All Posts For Selected Date Range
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
                Enable On Specific Posts
              </label>
              <p className="text-sm text-gray-600 mt-1">
                Enable Instaread Audio Player ONLY on posts in these categories or URLs.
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
                        onValueChange={(slug) => {
                          if (slug && !includeSlugs.includes(slug)) {
                            const newSlugs = [...includeSlugs, slug];
                            setIncludeSlugs(newSlugs);
                            updateFormData("enable_specific", undefined, undefined, undefined, newSlugs, undefined);
                          }
                        }}
                      >
                        <SelectTrigger className="w-full h-[50px]">
                          <SelectValue placeholder={loadingCategories ? "Loading categories..." : "Select a category to include"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-[200px]">
                          {availableCategories.length > 0 ? (
                            availableCategories.map(cat => (
                              <SelectItem key={cat.id} value={cat.slug} disabled={includeSlugs.includes(cat.slug)}>
                                {cat.name}
                              </SelectItem>
                            ))
                          ) : (
                            <div className="p-2 text-sm text-gray-500 text-center">
                              {loadingCategories ? "Loading..." : "No categories found"}
                            </div>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-xs text-gray-500">
                      • Pick one or more categories. Every post in the selected categories will have the player enabled. Leave empty if you only want to target individual URLs below.
                    </p>
                  </div>

                  <div className="border-t border-gray-200 my-4"></div>

                  {/* SECTION 2: INCLUDE URLS */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-700">2. Include Specific URLs</h3>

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
                Disable On Specific Posts
              </label>
              <p className="text-sm text-gray-600 mt-1">
                Enable Instaread Audio Player everywhere EXCEPT these specific posts.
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
                        onValueChange={(slug) => {
                          if (slug && !manualPostSlugs.includes(slug)) {
                            const newSlugs = [...manualPostSlugs, slug];
                            setManualPostSlugs(newSlugs);
                            updateFormData("manual", undefined, newSlugs, undefined);
                          }
                        }}
                      >
                        <SelectTrigger className="w-full h-[50px]">
                          <SelectValue placeholder={loadingCategories ? "Loading categories..." : "Select a category to exclude"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-[200px]">
                          {availableCategories.length > 0 ? (
                            availableCategories.map(cat => (
                              <SelectItem key={cat.id} value={cat.slug} disabled={manualPostSlugs.includes(cat.slug)}>
                                {cat.name}
                              </SelectItem>
                            ))
                          ) : (
                            <div className="p-2 text-sm text-gray-500 text-center">
                              {loadingCategories ? "Loading..." : "No categories found"}
                            </div>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-xs text-gray-500">
                      • Pick one or more categories. Every post in the selected categories will have the player disabled. Leave empty if you only want to target individual URLs below.
                    </p>
                  </div>

                  <div className="border-t border-gray-200 my-4"></div>

                  {/* SECTION 2: EXCLUDE URLS */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-gray-700">2. Exclude Specific URLs</h3>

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
