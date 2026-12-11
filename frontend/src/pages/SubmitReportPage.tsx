import React, { useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  Send,
  WifiOff,
  History,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import {
  EMERGENCY_CATEGORIES,
  EmergencyCategory,
  SAMPLE_COORDINATE_PRESETS,
  UrgencyLevel,
} from '../types';

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const maxWidth = 800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export const SubmitReportPage: React.FC = () => {
  const { session, submitReport, effectivelyOffline, setActivePage } = useResqnet();

  const [reporterName, setReporterName] = useState(
    session?.name || 'Volunteer J. Thomas'
  );
  const [category, setCategory] = useState<EmergencyCategory>('Medical emergency');
  const [description, setDescription] = useState('');
  const [peopleAffected, setPeopleAffected] = useState<string>('15');
  const [urgency, setUrgency] = useState<UrgencyLevel>('Critical');
  const [locationName, setLocationName] = useState('Velachery Lowlands (Ward 9)');
  const [latitude, setLatitude] = useState<string>('12.9784');
  const [longitude, setLongitude] = useState<string>('80.2219');
  const [imageData, setImageData] = useState<string | null>(null);
  const [backdateHours, setBackdateHours] = useState<number>(0);

  const [gpsStatus, setGpsStatus] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmittedId, setLastSubmittedId] = useState<string | null>(null);

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS unavailable on this browser; use manual entry or presets.');
      return;
    }
    setGpsStatus('Acquiring GPS fix...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(5));
        setLongitude(pos.coords.longitude.toFixed(5));
        setGpsStatus(
          `GPS locked (±${Math.round(pos.coords.accuracy)}m accuracy)`
        );
      },
      () => {
        setGpsStatus(
          'GPS signal blocked or denied — select a sample sector preset or enter coordinates manually.'
        );
      },
      { timeout: 6000 }
    );
  };

  const handlePresetSelect = (label: string) => {
    const preset = SAMPLE_COORDINATE_PRESETS.find((p) => p.label === label);
    if (preset) {
      setLocationName(preset.label);
      setLatitude(preset.lat.toString());
      setLongitude(preset.lng.toString());
      setGpsStatus(`Loaded coordinates for ${preset.label}`);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageData(compressed);
    } catch {
      setErrorMsg('Could not process the selected image.');
    }
  };

  const loadQuickDemoCase = (
    cat: EmergencyCategory,
    ppl: number,
    urg: UrgencyLevel,
    desc: string,
    locIdx: number
  ) => {
    const preset = SAMPLE_COORDINATE_PRESETS[locIdx] || SAMPLE_COORDINATE_PRESETS[0];
    setCategory(cat);
    setPeopleAffected(String(ppl));
    setUrgency(urg);
    setDescription(desc);
    setLocationName(preset.label);
    setLatitude(String(preset.lat));
    setLongitude(String(preset.lng));
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const ppl = Number(peopleAffected);
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (reporterName.trim().length < 2) {
      setErrorMsg('Please enter a valid reporter name.');
      return;
    }
    if (description.trim().length < 5) {
      setErrorMsg('Please provide at least 5 characters describing the emergency.');
      return;
    }
    if (!Number.isFinite(ppl) || ppl < 1) {
      setErrorMsg('Number of people affected must be 1 or greater.');
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setErrorMsg('Please enter valid Latitude (-90..90) and Longitude (-180..180).');
      return;
    }

    setSubmitting(true);
    try {
      const origTs =
        backdateHours > 0
          ? new Date(Date.now() - backdateHours * 3600 * 1000).toISOString()
          : new Date().toISOString();

      const saved = await submitReport({
        reporter_name: reporterName,
        category,
        description,
        people_affected: ppl,
        urgency,
        latitude: lat,
        longitude: lng,
        location_name: locationName,
        image_data: imageData,
        original_timestamp: origTs,
      });

      setLastSubmittedId(saved.id);
      setDescription('');
      setImageData(null);
      setBackdateHours(0);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Hackathon Demo Quick-Fill Strip */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <p className="text-xs font-bold text-[#101B2D] uppercase tracking-wide mb-2">
          Quick-Fill Hackathon Demo Scenarios (Step 3)
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              loadQuickDemoCase(
                'Medical emergency',
                15,
                'Critical',
                'Flooded clinic basement with 15 stranded patients requiring urgent trauma & insulin resupply.',
                0
              )
            }
            className="px-3 py-1.5 rounded-lg bg-white border border-red-200 hover:bg-red-50 text-xs font-semibold text-[#DC2626]"
          >
            1. Critical Medical (15 people)
          </button>
          <button
            type="button"
            onClick={() =>
              loadQuickDemoCase(
                'Drinking water shortage',
                50,
                'High',
                'Overhead water tank contaminated by flood runoff; 50 residents in urgent need of clean drinking water.',
                2
              )
            }
            className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 hover:bg-amber-50 text-xs font-semibold text-amber-800"
          >
            2. Water Shortage (50 people)
          </button>
          <button
            type="button"
            onClick={() =>
              loadQuickDemoCase(
                'Rescue required',
                8,
                'Critical',
                'Family of 8 trapped on rooftop surrounded by rising flood currents; boat evacuation required.',
                1
              )
            }
            className="px-3 py-1.5 rounded-lg bg-white border border-blue-200 hover:bg-blue-50 text-xs font-semibold text-[#2563EB]"
          >
            3. Rescue Request (8 people)
          </button>
        </div>
      </div>

      {/* Main Form Card */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden"
      >
        <div className="bg-[#101B2D] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Emergency Field Report Form</h2>
            <p className="text-xs text-slate-300">
              Saves locally in IndexedDB first — zero data loss under offline or weak networks.
            </p>
          </div>
          {effectivelyOffline && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/20 text-red-200 text-xs font-semibold border border-red-400/30">
              <WifiOff className="w-3.5 h-3.5" />
              Offline Ready
            </span>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-[#DC2626] rounded-lg px-4 py-3 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {lastSubmittedId && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-sm">
                    Report {lastSubmittedId} saved safely!
                  </p>
                  <p className="text-emerald-800 mt-0.5">
                    {effectivelyOffline
                      ? 'Stored in IndexedDB as PENDING. Switch network ONLINE to observe automatic synchronization.'
                      : 'Stored in IndexedDB and synchronized to backend.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('sync-queue')}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold hover:bg-emerald-700"
              >
                View Sync Queue →
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Reporter Name *
              </label>
              <input
                type="text"
                required
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Emergency Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EmergencyCategory)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {EMERGENCY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Urgency Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Urgency Level *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(['Low', 'Medium', 'High', 'Critical'] as UrgencyLevel[]).map((lvl) => {
                const active = urgency === lvl;
                const activeColors: Record<UrgencyLevel, string> = {
                  Low: 'border-[#16A34A] bg-emerald-50 text-[#16A34A]',
                  Medium: 'border-[#2563EB] bg-blue-50 text-[#2563EB]',
                  High: 'border-[#F59E0B] bg-amber-50 text-amber-800',
                  Critical: 'border-[#DC2626] bg-red-50 text-[#DC2626]',
                };
                return (
                  <button
                    type="button"
                    key={lvl}
                    onClick={() => setUrgency(lvl)}
                    className={`py-2.5 px-3 rounded-lg border-2 text-xs font-bold transition-all ${
                      active
                        ? activeColors[lvl]
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          {/* People Affected & Timestamp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Number of People Affected *
              </label>
              <input
                type="number"
                min={1}
                max={100000}
                required
                value={peopleAffected}
                onChange={(e) => setPeopleAffected(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Creation Timestamp (Auto-Generated)
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                <span>
                  {backdateHours > 0
                    ? `Backdated -${backdateHours}h (Out-of-order demo)`
                    : `${new Date().toLocaleString()} (Live UTC preserved)`}
                </span>
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Situation Description *
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe injuries, water levels, road access, or critical supplies needed..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          {/* Location & GPS */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#2563EB]" />
                Location (GPS or Manual Coordinates)
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleDetectGps}
                  className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Use Device GPS
                </button>
                <select
                  onChange={(e) => handlePresetSelect(e.target.value)}
                  value=""
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="">Sample Disaster Zones...</option>
                  {SAMPLE_COORDINATE_PRESETS.map((p) => (
                    <option key={p.label} value={p.label}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {gpsStatus && <p className="text-xs text-[#2563EB] font-medium">{gpsStatus}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Latitude
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Longitude
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Area / Landmark Name
                </label>
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="e.g., Ward 9 Relief Hall"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Optional Image Upload & Out-of-order Demo Control */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-dashed border-slate-300 rounded-xl p-3.5">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-slate-500" />
                Optional Field Photo (Stored Offline)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 w-full"
              />
              {imageData && (
                <div className="mt-2 flex items-center gap-2">
                  <img
                    src={imageData}
                    alt="Preview"
                    className="h-12 w-12 rounded object-cover border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => setImageData(null)}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <History className="w-4 h-4 text-purple-600" />
                Out-of-Order Timestamp Demo (Optional)
              </label>
              <select
                value={backdateHours}
                onChange={(e) => setBackdateHours(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value={0}>Current live timestamp (Normal)</option>
                <option value={3}>Created 3 hours ago (Delayed arrival demo)</option>
                <option value={6}>Created 6 hours ago (Out-of-order batch demo)</option>
                <option value={12}>Created 12 hours ago (Aging priority boost demo)</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting
              ? 'Saving Report...'
              : effectivelyOffline
              ? 'Save Emergency Report Offline (IndexedDB)'
              : 'Submit & Synchronize Emergency Report'}
          </button>
        </div>
      </form>
    </div>
  );
};
