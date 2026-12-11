import { MapPin, Star, Users } from 'lucide-react';
import { useReServe } from '../context/ReServeContext';
import { CommunityNeedRadar } from '../components/shared/CommunityNeedRadar';
import { DEMO_RADAR_ZONES } from '../data/demoData';

export function CommunityPage() {
  const { ngos, ngoRequirements, ratings, isLiveSupabase } = useReServe();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
          Community Need Radar &amp; Partner Network
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Neighbourhood meal demand, registered NGO kitchens, and verified handover reviews.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7">
          <CommunityNeedRadar variant="expanded" />
        </div>

        <div className="xl:col-span-5 reserve-card rounded-2xl p-5 space-y-3">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
            {isLiveSupabase ? 'Active NGO Requirements' : 'Zone Demand Breakdown'}
          </h2>
          {isLiveSupabase && ngoRequirements.length === 0 ? (
            <p className="text-xs text-slate-500 py-6">
              No active NGO requirements posted yet. Registered NGOs can publish their required plates and categories from the NGO Dashboard.
            </p>
          ) : isLiveSupabase ? (
            <div className="space-y-2.5">
              {ngoRequirements.map((req) => (
                <div
                  key={req.id}
                  className="p-3 rounded-xl border border-[#E5EFE9] dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {req.ngoName}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {req.foodCategories.join(', ')} · {req.requiredDeliveryTime}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-num text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      {req.fulfilledPlates}/{req.requiredPlates} plates
                    </p>
                    <p className="text-[11px] font-semibold text-amber-600">{req.urgency}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {DEMO_RADAR_ZONES.map((zone) => (
                <div
                  key={zone.id}
                  className="p-3 rounded-xl border border-[#E5EFE9] dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                      {zone.area}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {zone.activeNgos} active NGOs · {zone.needLevel}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                      {zone.platesNeeded} plates
                    </p>
                    <p className="text-[11px] font-semibold text-amber-600">
                      +{zone.demandIncreasePct}% demand
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Registered NGO Directory */}
      <div className="reserve-card rounded-2xl p-5">
        <h2 className="font-display font-bold text-base text-slate-900 dark:text-white mb-4">
          Verified NGO Distribution Partners
        </h2>
        {ngos.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            No NGOs registered in the database yet. Register an NGO account to appear in the directory.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {ngos.map((ngo) => (
              <div
                key={ngo.id}
                className="p-4 rounded-xl border border-[#E5EFE9] dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                    {ngo.name}
                  </h3>
                  <span className="inline-flex items-center gap-0.5 text-xs font-mono-num font-bold text-amber-600">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    {ngo.rating}
                  </span>
                </div>
                <p className="text-xs text-slate-500">{ngo.location}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-emerald-700" />
                  Serves {ngo.communitiesServed} communities · Needs{' '}
                  <strong className="font-mono-num">
                    {Math.max(0, ngo.requiredPlates - ngo.fulfilledPlates)}
                  </strong>{' '}
                  more plates
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Community Feedback */}
      <div className="reserve-card rounded-2xl p-5 space-y-3">
        <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
          Recent Handover Reviews
        </h2>
        {ratings.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            No food-condition reviews submitted yet. Reviews appear once NGOs confirm incoming food deliveries.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ratings.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#F7FAF8] dark:bg-slate-900/60 border border-[#E5EFE9] dark:border-slate-800"
              >
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {item.fromName} → {item.toName}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  &ldquo;{item.comment}&rdquo;
                </p>
                <p className="text-[11px] text-slate-400 mt-2">
                  {item.score}/5 · {item.date}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
