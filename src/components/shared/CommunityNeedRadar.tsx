import { useMemo, useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { DEMO_NGOS, DEMO_RADAR_ZONES } from '../../data/demoData';
import type { RadarZone } from '../../types/reserve';
import { ReServeGoogleMap, type ReServeMapMarker } from '../maps/ReServeGoogleMap';

interface CommunityNeedRadarProps {
  variant?: 'compact' | 'expanded';
  onViewMap?: () => void;
  onSelectZone?: (zone: RadarZone) => void;
}

export function CommunityNeedRadar({
  variant = 'compact',
  onViewMap,
  onSelectZone,
}: CommunityNeedRadarProps) {
  const [activeZone, setActiveZone] = useState<RadarZone>(DEMO_RADAR_ZONES[0]);

  const handleSelect = (zone: RadarZone) => {
    setActiveZone(zone);
    onSelectZone?.(zone);
  };

  const ngoMarkers = useMemo<ReServeMapMarker[]>(
    () =>
      DEMO_NGOS.filter((n) => n.latitude != null && n.longitude != null).map((n) => ({
        id: n.id,
        title: n.name,
        subtitle: `${n.needLevel} · Needs ${n.requiredPlates} plates`,
        address: n.location,
        lat: n.latitude!,
        lng: n.longitude!,
        category: 'ngo',
        badge: n.needLevel,
        meta: `${n.distanceKm} km`,
      })),
    [],
  );

  return (
    <div className="reserve-card rounded-2xl p-5 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2 mb-3.5">
        <div>
          <h3 className="font-display font-semibold text-base text-slate-900">
            Community Need &amp; NGO Network
          </h3>
          <p className="text-xs text-slate-500">
            Verified NGO kitchens and neighbourhood meal requirements on Google Maps
          </p>
        </div>
        {onViewMap && (
          <button
            type="button"
            onClick={onViewMap}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View All
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div
        className={`grid grid-cols-1 ${
          variant === 'expanded' ? 'lg:grid-cols-12' : ''
        } gap-4 items-stretch`}
      >
        {/* Real Google Map (zero fake SVG roads) */}
        <div className={variant === 'expanded' ? 'lg:col-span-7' : ''}>
          <ReServeGoogleMap
            markers={ngoMarkers}
            heightClass={variant === 'compact' ? 'h-[210px]' : 'h-[270px]'}
          />
        </div>

        {/* Structured Zone Demand Breakdown */}
        <div
          className={`${
            variant === 'expanded' ? 'lg:col-span-5' : ''
          } flex flex-col justify-between space-y-2.5`}
        >
          <div className="space-y-2">
            {DEMO_RADAR_ZONES.slice(0, 4).map((zone) => {
              const selected = zone.id === activeZone.id;
              const barPct = Math.min(100, Math.round((zone.platesNeeded / 520) * 100));
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => handleSelect(zone)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#087F5B] bg-[#E8F5EE]/70'
                      : 'border-slate-100 hover:border-[#087F5B]/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-900">{zone.area}</span>
                    <span className="font-mono-num font-semibold text-[#145A43]">
                      {zone.platesNeeded} plates
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        zone.needLevel === 'High Need' ? 'bg-amber-500' : 'bg-[#087F5B]'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs text-slate-600 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#087F5B] shrink-0" />
              <span>
                Priority zone: <strong className="text-slate-900">{activeZone.area}</strong> (
                {activeZone.activeNgos} active NGOs)
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
