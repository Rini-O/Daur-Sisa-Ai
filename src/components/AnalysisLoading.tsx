import { useEffect, useState } from 'react';
import { Leaf, Recycle } from 'lucide-react';

const SCAN_STAGES = [
  'Mengidentifikasi jenis material organik dan anorganik dari foto...',
  'Menyusun tips pemilahan & penyimpanan yang aman bagi lingkungan...',
  'Merancang 3 ide proyek pupuk dan kerajinan tangan sesuai alat rumahmu...',
];

interface AnalysisLoadingProps {
  statusMessage?: string | null;
}

export function AnalysisLoading({ statusMessage }: AnalysisLoadingProps) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1) % SCAN_STAGES.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      aria-live="polite"
      aria-busy="true"
      className="mt-10 rounded-2xl border border-[#CCD9C7] bg-white p-6 sm:p-8"
    >
      <div className="flex flex-col items-center text-center">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-[#CCD9C7] bg-[#F4F7F3] text-[#466C4D]">
          <Leaf className="h-7 w-7 animate-pulse" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-display text-xl font-semibold text-[#1B2E20] sm:text-2xl">
          {statusMessage || 'Sedang memindai jenis sampah dan merancang ide daur ulang...'}
        </h2>
        <p className="mt-2 max-w-lg text-sm text-[#556B59]">
          {statusMessage
            ? 'Mohon tunggu sebentar, koneksi ke server AI sedang diulang otomatis tanpa perlu mengunggah ulang foto.'
            : SCAN_STAGES[stageIndex]}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {[1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="flex flex-col gap-4 rounded-xl border border-[#E5ECE2] bg-[#FAF8F3]/70 p-5"
          >
            <div className="flex items-center justify-between">
              <div className="h-5 w-28 animate-pulse rounded bg-[#E5ECE2]" />
              <div className="h-4 w-16 animate-pulse rounded bg-[#E5ECE2]" />
            </div>
            <div className="h-6 w-3/4 animate-pulse rounded bg-[#DCE4D9]" />
            <div className="space-y-2 pt-2">
              <div className="h-3.5 w-full animate-pulse rounded bg-[#E5ECE2]" />
              <div className="h-3.5 w-5/6 animate-pulse rounded bg-[#E5ECE2]" />
              <div className="h-3.5 w-4/6 animate-pulse rounded bg-[#E5ECE2]" />
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs text-[#7B9B7E]">
              <Recycle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Menyiapkan langkah proyek #{slot}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
