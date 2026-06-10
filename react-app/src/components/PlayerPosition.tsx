import { useState, useEffect } from "react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";

interface PlayerPositionProps {
    formData: {
        playerPosition?: {
            useDefault: boolean;
            customElement?: string;
            position?: "above" | "below" | "inside";
        };
    };
    onChange: (data: {
        useDefault: boolean;
        customElement?: string;
        position?: "above" | "below" | "inside";
    }) => void;
    readOnly?: boolean;
}

export default function PlayerPosition({ formData, onChange, readOnly = false }: PlayerPositionProps) {
    const [selectedOption, setSelectedOption] = useState<"default" | "customize">(
        formData.playerPosition?.useDefault === false ? "customize" : "default"
    );

    // Re-sync internal state when formData changes (e.g. after a sync pull)
    useEffect(() => {
        setSelectedOption(formData.playerPosition?.useDefault === false ? "customize" : "default");
    }, [formData.playerPosition?.useDefault]);

    const handleOptionChange = (option: "default" | "customize") => {
        if (!readOnly) {
            setSelectedOption(option);
            if (option === "default") {
                onChange({ useDefault: true });
            } else {
                onChange({
                    useDefault: false,
                    customElement: "",
                    position: formData.playerPosition?.position || "above",
                });
            }
        }
    };

    const handleElementChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        onChange({
            useDefault: false,
            customElement: e.target.value,
            position: formData.playerPosition?.position || "above",
        });
    };

    const handlePositionChange = (value: string) => {
        onChange({
            useDefault: false,
            customElement: formData.playerPosition?.customElement || "",
            position: value as "above" | "below" | "inside",
        });
    };

    return (
        <div className="bg-white border border-gray-200 rounded">
            <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                <h2 className="text-sm font-semibold text-gray-900">Player Position</h2>
            </div>

            <div className="divide-y divide-gray-100">
                {/* Position Mode */}
                <div className="grid grid-cols-12 gap-6 px-6 py-5">
                    <div className="col-span-4">
                        <label className="text-sm font-medium text-gray-900">
                            Position Mode
                        </label>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Choose placement method
                        </p>
                    </div>
                    <div className="col-span-8 space-y-3">
                        <label className="flex items-center gap-3 cursor-pointer group">
                            <input
                                type="radio"
                                name="playerPosition"
                                value="default"
                                checked={selectedOption === "default"}
                                onChange={() => handleOptionChange("default")}
                                className="w-4 h-4 text-blue-600"
                                disabled={readOnly}
                            />
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-medium text-gray-900">
                                        Default Position
                                    </span>
                                    <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded font-medium">
                                        Recommended
                                    </span>
                                </div>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Automatically placed above article content
                                </p>
                            </div>
                        </label>

                        <label className="flex items-center gap-3 cursor-pointer group">
                            <input
                                type="radio"
                                name="playerPosition"
                                value="customize"
                                checked={selectedOption === "customize"}
                                onChange={() => handleOptionChange("customize")}
                                className="w-4 h-4 text-blue-600"
                                disabled={readOnly}
                            />
                            <div>
                                <span className="text-sm font-medium text-gray-900 block">
                                    Custom Position
                                </span>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Specify custom element and placement
                                </p>
                            </div>
                        </label>
                    </div>
                </div>

                {/* Custom Fields */}
                {selectedOption === "customize" && (
                    <>
                        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
                            <div className="col-span-4">
                                <label className="text-sm font-medium text-gray-900">
                                    CSS Selector <span className="text-red-500">*</span>
                                </label>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Target element selector
                                </p>
                            </div>
                            <div className="col-span-8">
                                <Input
                                    type="text"
                                    value={formData.playerPosition?.customElement || ""}
                                    onChange={handleElementChange}
                                    placeholder=".article-content"
                                    disabled={readOnly}
                                />
                                <p className="text-xs text-gray-500 mt-2">
                                    Examples: <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">.article-content</code>, <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">#main-post</code>
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
                            <div className="col-span-4">
                                <label className="text-sm font-medium text-gray-900">
                                    Placement <span className="text-red-500">*</span>
                                </label>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Relative to element
                                </p>
                            </div>
                            <div className="col-span-8">
                                <Select
                                    value={formData.playerPosition?.position || "above"}
                                    onValueChange={handlePositionChange}
                                    disabled={readOnly}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="above">Above the element</SelectItem>
                                        <SelectItem value="below">Below the element</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
