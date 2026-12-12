import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Hammer,
  Leaf,
  Package,
  RotateCcw,
  Sprout,
  Wrench,
} from 'lucide-react';
import type { AnalysisResponse, MaterialCategory } from '../types';

interface ResultsSectionProps {
  result: AnalysisResponse;
  onReset: () => void;
}

function getCategoryStyle(category: MaterialCategory) {
  switch (category) {
    case 'Organik':
      return {
        pill: 'border-[#B8D2BC] bg-[#E7F2E9] text-[#1E4F2C]',
        label: 'Organik',
        Icon: Leaf,
      };
    case 'B3 / Khusus':
      return {
        pill: 'border-[#EED192] bg-[#FEF4DE] text-[#854D0E]',
        label: 'B3 / Khusus',
        Icon: AlertTriangle,
      };
    case 'Anorganik':
    default:
      return {
        pill: 'border-[#F0C8B6] bg-[#FDF1EB] text-[#9A3B16]',
        label: 'Anorganik',
        Icon: Package,
      };
  }
}

export function ResultsSection({ result, onReset }: ResultsSectionProps) {
  // Track optional step checkoffs per project card so users can mark progress
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const toggleStep = (projectIdx: number, stepIdx: number) => {
    const key = `${projectIdx}-${stepIdx}`;
    setCheckedSteps((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <section
      id="hasil-analisis"
      aria-label="Hasil Analisis DaurSisa AI"
      className="mt-10 space-y-8"
    >
      {/* Material Terdeteksi + Tips Pemilahan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#CCD9C7] bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-[#1B2E20]">
              Material Terdeteksi
            </h2>
            <span className="text-xs font-medium text-[#556B59] tabular-nums">
              {result.detectedMaterials.length} objek teridentifikasi
            </span>
          </div>

          {result.detectedMaterials.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-2.5">
              {result.detectedMaterials.map((item, idx) => {
                const style = getCategoryStyle(item.category);
                const Icon = style.Icon;
                return (
                  <li
                    key={`${item.name}-${idx}`}
                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium ${style.pill}`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="font-semibold">{item.name}</span>
                    <span aria-hidden="true" className="opacity-45">
                      ·
                    </span>
                    <span className="opacity-90">{style.label}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[#556B59]">
              Belum ada objek sampah spesifik yang teridentifikasi. Coba unggah foto dengan pencahayaan lebih terang.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#CCD9C7] bg-[#F4F7F3] p-6 lg:col-span-5">
          <div className="flex items-center gap-2.5 text-[#33533A]">
            <Sprout className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#1B2E20]">
              Tips Pemilahan &amp; Lingkungan
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#2C4231]">
            {result.sortingTip}
          </p>
        </div>
      </div>

      {/* 3 Rekomendasi Proyek Daur Ulang */}
      <div>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#1B2E20]">
              3 Rekomendasi Proyek Daur Ulang
            </h2>
            <p className="mt-1 text-sm text-[#556B59]">
              Pilih proyek yang paling sesuai dengan waktu dan perlengkapanmu. Klik angka langkah untuk menandai progres.
            </p>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#CCD9C7] bg-white px-4 py-2 text-sm font-semibold text-[#1B2E20] transition-colors hover:bg-[#F4F7F3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466C4D] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Coba Foto Lain
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {result.projects.map((project, projectIdx) => {
            const isCompost = project.category === 'Pupuk / Kompos';
            return (
              <article
                key={`${project.title}-${projectIdx}`}
                className="flex flex-col rounded-2xl border border-[#CCD9C7] bg-white p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                        isCompost
                          ? 'border-[#B8D2BC] bg-[#E7F2E9] text-[#1E4F2C]'
                          : 'border-[#F0C8B6] bg-[#FDF1EB] text-[#9A3B16]'
                      }`}
                    >
                      {isCompost ? (
                        <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Hammer className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {project.category}
                    </span>
                    <span className="font-mono text-xs text-[#6B7F6E] tabular-nums">
                      0{projectIdx + 1}
                    </span>
                  </div>

                  <h3 className="mt-3.5 font-display text-xl font-semibold leading-snug text-[#1B2E20] text-balance">
                    {project.title}
                  </h3>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[#4C6250] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-[#628469]" aria-hidden="true" />
                      {project.estimatedTime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Kesulitan: {project.difficulty}</span>
                  </div>
                </div>

                <div className="my-5 border-t border-[#E5ECE2]" />

                <div className="space-y-4 text-sm">
                  <div>
                    <h4 className="text-xs font-semibold tracking-wide text-[#466C4D]">
                      Material dari Foto yang Digunakan
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#1B2E20]">
                      {project.materialsFromPhoto.join(', ')}
                    </p>
                  </div>

                  <div>
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#466C4D]">
                      <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                      Alat &amp; Bahan Tambahan Minimal
                    </h4>
                    <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-sm text-[#394E3D]">
                      {project.extraToolsAndMaterials.map((tool, tIdx) => (
                        <li key={tIdx} className="flex items-center gap-1.5">
                          <span
                            className="h-1 w-1 rounded-full bg-[#7B9B7E]"
                            aria-hidden="true"
                          />
                          <span>{tool}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="my-5 border-t border-[#E5ECE2]" />

                <div className="flex-1">
                  <h4 className="text-xs font-semibold tracking-wide text-[#466C4D]">
                    Langkah Pembuatan
                  </h4>
                  <ol className="mt-3 space-y-2.5">
                    {project.steps.map((step, stepIdx) => {
                      const isDone = Boolean(checkedSteps[`${projectIdx}-${stepIdx}`]);
                      return (
                        <li key={stepIdx}>
                          <button
                            type="button"
                            onClick={() => toggleStep(projectIdx, stepIdx)}
                            className="group flex w-full items-start gap-3 rounded-lg p-1.5 text-left transition-colors hover:bg-[#FAF8F3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466C4D]"
                          >
                            <span
                              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-medium tabular-nums transition-colors ${
                                isDone
                                  ? 'border-[#466C4D] bg-[#466C4D] text-white'
                                  : 'border-[#CCD9C7] bg-[#F4F7F3] text-[#33533A] group-hover:border-[#466C4D]'
                              }`}
                            >
                              {isDone ? (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                stepIdx + 1
                              )}
                            </span>
                            <span
                              className={`text-sm leading-relaxed transition-colors ${
                                isDone ? 'text-[#6B7F6E] line-through' : 'text-[#1B2E20]'
                              }`}
                            >
                              {step}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#466C4D] bg-white px-6 py-2.5 text-sm font-semibold text-[#33533A] transition-colors hover:bg-[#F4F7F3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466C4D] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Coba Foto Lain
          </button>
        </div>
      </div>
    </section>
  );
}
