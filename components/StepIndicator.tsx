import React from 'react';
import { AppStep } from '../types';

interface StepIndicatorProps {
  currentStep: AppStep;
}

export const StepIndicator: React.FC<StepIndicatorProps> = ({ currentStep }) => {
  const steps = [
    { num: 1, label: '入力' },
    { num: 2, label: '確認' },
    { num: 3, label: '見積' },
  ];

  return (
    <div className="w-full py-4 px-6 bg-white shadow-sm sticky top-0 z-20">
      <div className="flex justify-between items-center relative max-w-md mx-auto">
        {/* Progress Bar Background */}
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-slate-200 -z-10 rounded-full"></div>
        
        {/* Active Progress Bar */}
        <div 
          className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-blue-600 -z-10 rounded-full transition-all duration-300 ease-in-out"
          style={{ width: `${((currentStep - 1) / 2) * 100}%` }}
        ></div>

        {steps.map((step) => {
          const isActive = currentStep >= step.num;
          const isCurrent = currentStep === step.num;

          return (
            <div key={step.num} className="flex flex-col items-center bg-white px-1">
              <div 
                className={`
                  w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-colors duration-300
                  ${isActive ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300 text-slate-400'}
                  ${isCurrent ? 'ring-4 ring-blue-100' : ''}
                `}
              >
                {step.num}
              </div>
              <span className={`text-xs mt-1 font-medium ${isActive ? 'text-blue-700' : 'text-slate-400'}`}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};