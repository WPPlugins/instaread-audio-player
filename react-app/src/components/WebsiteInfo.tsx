import { WebsiteInfoProps } from "@/types";
import { Input } from "@/components/ui/input";

interface WebsiteInfoPropsWithErrors extends WebsiteInfoProps {
  errors?: {
    websiteName?: string;
    websiteUrl?: string;
    emailAddress?: string;
  };
}

export default function WebsiteInfo({ formData, onChange, readOnly = false, isUrlLocked = false, errors, onBlur }: WebsiteInfoPropsWithErrors) {
  return (
    <div className="bg-white border border-gray-200 rounded">
      <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
        <h2 className="text-sm font-semibold text-gray-900">Website Information</h2>
      </div>

      <div className="divide-y divide-gray-100">
        {/* Website Name */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
          <div className="col-span-4">
            <label htmlFor="websiteName" className="text-sm font-medium text-gray-900">
              Website Name <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Your site or blog name
            </p>
          </div>
          <div className="col-span-8">
            <Input
              id="websiteName"
              name="websiteName"
              type="text"
              value={formData.websiteName}
              onChange={onChange}
              onBlur={onBlur}
              placeholder="Your site or blog name"
              disabled={readOnly}
              className={errors?.websiteName ? "border-red-500" : ""}
            />
            {errors?.websiteName && (
              <p className="text-sm text-red-500 mt-1">{errors.websiteName}</p>
            )}
          </div>
        </div>

        {/* Website URL */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
          <div className="col-span-4">
            <label htmlFor="websiteUrl" className="text-sm font-medium text-gray-900">
              Homepage URL <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Your website&apos;s homepage URL
              {isUrlLocked && <span className="block text-amber-600 text-[10px] mt-1">(Locked after approval)</span>}
            </p>
          </div>
          <div className="col-span-8">
            <Input
              id="websiteUrl"
              name="websiteUrl"
              type="url"
              value={formData.websiteUrl || ''}
              onChange={onChange}
              onBlur={onBlur}
              placeholder="https://yoursite.com"
              disabled={readOnly || isUrlLocked}
              className={errors?.websiteUrl ? "border-red-500" : ""}
            />
            {errors?.websiteUrl && (
              <p className="text-sm text-red-500 mt-1">{errors.websiteUrl}</p>
            )}
          </div>
        </div>

        {/* Email Address */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
          <div className="col-span-4">
            <label htmlFor="emailAddress" className="text-sm font-medium text-gray-900">
              Email Address <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Contact email for notifications
            </p>
          </div>
          <div className="col-span-8">
            <Input
              id="emailAddress"
              name="emailAddress"
              type="email"
              value={formData.emailAddress}
              onChange={onChange}
              onBlur={onBlur}
              placeholder="you@yoursite.com"
              disabled={readOnly}
              className={errors?.emailAddress ? "border-red-500" : ""}
            />
            {errors?.emailAddress && (
              <p className="text-sm text-red-500 mt-1">{errors.emailAddress}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
