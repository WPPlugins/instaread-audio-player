import { AddVoiceModalProps } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function AddVoiceModal({
  isOpen,
  tempSelectedVoices,
  allMaleVoices,
  allFemaleVoices,
  onToggleVoice,
  onDiscard,
  onContinue,
}: AddVoiceModalProps) {
  if (!tempSelectedVoices) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onDiscard()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-center">Add Voices</DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-6" style={{ overflow: 'hidden', maxWidth: '100%', boxSizing: 'border-box' }}>
          {/* Male Voices Section */}
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Male ( Free Voice )</h3>
            <div className="flex flex-wrap gap-2" style={{ overflow: 'hidden', maxWidth: '100%' }}>
              {allMaleVoices.map((voice) => {
                const isSelected = tempSelectedVoices.male.includes(voice);
                return (
                  <div
                    key={voice}
                    className={`inline-flex items-center justify-center gap-[6px] min-w-[74px] h-[40px] py-[15px] px-[10px] rounded-full text-[14px] font-medium border whitespace-nowrap cursor-pointer transition-all ${
                      isSelected
                        ? "text-gray-800"
                        : "bg-white text-gray-800 border-gray-300"
                    }`}
                    style={isSelected ? { backgroundColor: '#D9EBF8', borderColor: '#0179D0', borderWidth: '1px', maxWidth: '100%', boxSizing: 'border-box', flexShrink: 0 } : { borderWidth: '1px', maxWidth: '100%', boxSizing: 'border-box', flexShrink: 0 }}
                    onClick={() => onToggleVoice("male", voice)}
                  >
                    <span>{voice}</span>
                    {isSelected && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleVoice("male", voice);
                        }}
                        className="flex-shrink-0 flex items-center justify-center ml-1"
                      >
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 12 12"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <circle cx="6" cy="6" r="6" fill="black" />
                          <path
                            d="M8 4L4 8M4 4L8 8"
                            stroke="white"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Female Voices Section */}
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Female ( Free Voice )</h3>
            <div className="flex flex-wrap gap-2" style={{ overflow: 'hidden', maxWidth: '100%' }}>
              {allFemaleVoices.map((voice) => {
                const isSelected = tempSelectedVoices.female.includes(voice);
                return (
                  <div
                    key={voice}
                    className={`inline-flex items-center justify-center gap-[6px] min-w-[74px] h-[40px] py-[15px] px-[10px] rounded-full text-[14px] font-medium border whitespace-nowrap cursor-pointer transition-all ${
                      isSelected
                        ? "text-gray-800"
                        : "bg-white text-gray-800 border-gray-300"
                    }`}
                    style={isSelected ? { backgroundColor: '#D9EBF8', borderColor: '#0179D0', borderWidth: '1px', maxWidth: '100%', boxSizing: 'border-box', flexShrink: 0 } : { borderWidth: '1px', maxWidth: '100%', boxSizing: 'border-box', flexShrink: 0 }}
                    onClick={() => onToggleVoice("female", voice)}
                  >
                    <span>{voice}</span>
                    {isSelected && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleVoice("female", voice);
                        }}
                        className="flex-shrink-0 flex items-center justify-center ml-1"
                      >
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 12 12"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <circle cx="6" cy="6" r="6" fill="black" />
                          <path
                            d="M8 4L4 8M4 4L8 8"
                            stroke="white"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onDiscard}
            className="border-blue-600 text-blue-600 hover:bg-blue-50"
          >
            Discard
          </Button>
          <Button
            type="button"
            onClick={onContinue}
            className="bg-blue-600 text-white hover:bg-blue-700"
          >
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

