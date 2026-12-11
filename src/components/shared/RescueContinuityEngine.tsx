import { AlertCircle, ArrowRight, CheckCircle2, PackageCheck, RefreshCw, Truck } from 'lucide-react';
import { useReServe } from '../../context/ReServeContext';
import { FOOD_PHOTO_BY_THEME } from '../../data/demoData';

const STEPS = [
  { step: 1, label: 'NGO Cancelled', icon: AlertCircle, tone: 'danger' },
  { step: 2, label: 'Backup NGO Activated', icon: CheckCircle2, tone: 'success' },
  { step: 3, label: 'Runner Assigned', icon: Truck, tone: 'info' },
  { step: 4, label: 'Delivery In Progress', icon: PackageCheck, tone: 'info' },
  { step: 5, label: 'Success!', icon: CheckCircle2, tone: 'success' },
] as const;

export function RescueContinuityEngine({ onViewDetails }: { onViewDetails?: () => void }) {
  const { continuityEvent, simulateContinuityStep } = useReServe();

  return (
    <div className="reserve-card rounded-2xl p-5 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            Rescue Continuity Engine
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Automatic failover protects {continuityEvent.mealsAtRisk} meals when a drop cancels
          </p>
        </div>
        <button
          type="button"
          onClick={simulateContinuityStep}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Step Failover
        </button>
      </div>

      {/* 5-step horizontal pipeline */}
      <div className="grid grid-cols-5 gap-2 items-start py-2">
        {STEPS.map((item, idx) => {
          const Icon = item.icon;
          const isReached = continuityEvent.currentStep >= item.step;
          const isDanger = item.tone === 'danger';
          const circleClasses = isReached
            ? isDanger
              ? 'border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
              : 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
            : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-800';

          return (
            <div key={item.step} className="relative flex flex-col items-center text-center">
              {idx < STEPS.length - 1 && (
                <div
                  className={`hidden sm:block absolute top-4 left-[60%] w-[80%] h-[2px] ${
                    continuityEvent.currentStep > item.step
                      ? 'bg-emerald-500'
                      : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              )}
              <div
                className={`relative z-10 w-8 h-8 rounded-full border-2 flex items-center justify-center transition-colors ${circleClasses}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="mt-2 text-[11px] font-medium text-slate-700 dark:text-slate-300 leading-tight">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Backup NGO + Recovery Progress */}
      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
        <div className="sm:col-span-7 flex items-center gap-3">
          <img
            src={FOOD_PHOTO_BY_THEME.biryani}
            alt={continuityEvent.dishSummary}
            className="w-14 h-14 rounded-xl object-cover border border-[#E5EFE9] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              Backup NGO: {continuityEvent.backupNgo}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Location: {continuityEvent.backupDistanceKm} km away · Runner: {continuityEvent.runnerName}
            </p>
            {onViewDetails && (
              <button
                type="button"
                onClick={onViewDetails}
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                View Details
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="sm:col-span-5">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-800 dark:text-slate-200">Recovery Status</span>
            <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
              {continuityEvent.recoveryPercent}%
            </span>
          </div>
          <div className="w-full h-2.5 bg-emerald-50 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all duration-300"
              style={{ width: `${continuityEvent.recoveryPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
            {continuityEvent.mealsAtRisk} meals safely rerouted · Zero spoilage
          </p>
        </div>
      </div>
    </div>
  );
}
