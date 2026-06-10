interface StepperProps {
  currentStep: number; // 1 = Install, 2 = Configure, 3 = Activate
}

export default function Stepper({ currentStep }: StepperProps) {
  const steps = [
    { number: 1, label: "Install", completed: currentStep > 1 },
    { number: 2, label: "Configure", completed: currentStep > 2 },
    { number: 3, label: "Activate", completed: currentStep > 3 },
  ];

  return (
    <div className="w-full mb-12">
      <div className="flex items-center justify-center">
        <div className="relative flex items-center justify-between w-full max-w-2xl">
          {steps.map((step, index) => (
            <div key={step.number} className="flex flex-col items-center flex-1 relative">
              {/* Connector Line */}
              {index > 0 && (
                <div className="absolute top-6 right-[50%] w-full h-0.5 bg-gray-200 z-0">
                  {/* Animated fill overlay */}
                  {steps[index - 1].completed && (
                    <div className="h-full bg-[#484444] animate-fill-line" />
                  )}
                </div>
              )}

              {/* Step Circle */}
                <div
                className={`w-12 h-12 rounded-full flex items-center justify-center font-semibold text-base border-2 relative z-10 ${step.completed
                  ? "border-[#484444] bg-[#484444] animate-fill-green"
                  : currentStep === step.number
                    ? "bg-[#484444] text-white border-[#3d3a3a] animate-scale-in"
                    : "bg-white text-gray-500 border-gray-300"
                  }`}
              >
                {step.completed ? (
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="animate-checkmark"
                  >
                    <path
                      d="M20 6L9 17L4 12"
                      stroke="white"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <span className="text-base font-semibold">{step.number}</span>
                )}
              </div>

              {/* Step Label */}
              <span
                className={`mt-3 text-sm font-semibold transition-colors duration-300 ${step.completed
                  ? "text-[#484444]"
                  : currentStep === step.number
                    ? "text-[#484444]"
                    : "text-gray-500"
                  }`}
              >
                {step.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
