import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Leaf,
  Package,
  Recycle,
  ShieldAlert,
  Sprout,
} from 'lucide-react';
import { AnalysisLoading } from './components/AnalysisLoading';
import { PhotoUploadArea } from './components/PhotoUploadArea';
import { ResultsSection } from './components/ResultsSection';
import type { AnalysisResponse, EffortLevel, WasteFocus } from './types';
import type { ProcessedImage } from './utils/imageUtils';

const WASTE_FOCUS_OPTIONS: WasteFocus[] = [
  'Deteksi Otomatis (Semua)',
  'Sampah Organik (Pupuk / Kompos)',
  'Sampah Anorganik (Kerajinan / Upcycle)',
];

const EFFORT_LEVEL_OPTIONS: EffortLevel[] = [
  'Sederhana (Alat Rumah Tangga)',
  'Menengah (Perlu Alat Potong/Lem)',
  'Proyek Kreatif / Kompos Rutin',
];

const QUICK_NOTES = [
  'Untuk anak SD',
  'Lahan sempit / apartemen',
  'Tanpa bahan kimia',
];

const RETRY_DELAYS_MS = [2000, 4000, 6000];
const SERVER_FULL_MESSAGE =
  'Server AI sedang penuh saat ini, silakan tunggu 10 detik lalu klik tombol analisis lagi.';

function waitWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export default function App() {
  const workbenchRef = useRef<HTMLElement>(null);
  const statusAnchorRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [image, setImage] = useState<ProcessedImage | null>(null);
  const [focusType, setFocusType] = useState<WasteFocus>('Deteksi Otomatis (Semua)');
  const [effortLevel, setEffortLevel] = useState<EffortLevel>('Sederhana (Alat Rumah Tangga)');
  const [notes, setNotes] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [retryStatusMessage, setRetryStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleImageChange = (nextImage: ProcessedImage | null) => {
    setImage(nextImage);
    setErrorMessage(null);
  };

  const handleQuickNote = (snippet: string) => {
    setNotes((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return snippet;
      if (trimmed.toLowerCase().includes(snippet.toLowerCase())) return prev;
      return `${trimmed}, ${snippet}`;
    });
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setImage(null);
    setFocusType('Deteksi Otomatis (Semua)');
    setEffortLevel('Sederhana (Alat Rumah Tangga)');
    setNotes('');
    setResult(null);
    setErrorMessage(null);
    setRetryStatusMessage(null);
    setIsLoading(false);
    workbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!image) {
      setErrorMessage('Unggah atau ambil foto sampah terlebih dahulu sebelum memulai analisis.');
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setRetryStatusMessage(null);
    setResult(null);

    window.setTimeout(() => {
      statusAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);

    try {
      const requestBody = JSON.stringify({
        imageBase64: image.base64,
        mimeType: image.mimeType,
        focusType,
        effortLevel,
        notes: notes.trim(),
      });

      const maxRetries = RETRY_DELAYS_MS.length; // 3 kali percobaan ulang (2s, 4s, 6s)
      let finalPayload: AnalysisResponse | null = null;

      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        if (attempt > 0) {
          setRetryStatusMessage(
            `Server AI sedang padat, mencoba menghubungkan kembali (percobaan ke-${attempt})...`
          );
          await waitWithAbort(RETRY_DELAYS_MS[attempt - 1], controller.signal);
        }

        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
          signal: controller.signal,
        });

        const payload = (await response.json().catch(() => null)) as
          | AnalysisResponse
          | { message?: string; code?: string }
          | null;

        const isBusy503 =
          response.status === 503 &&
          (!payload || !('code' in payload) || payload.code !== 'API_KEY_MISSING');

        if (isBusy503) {
          if (attempt < maxRetries) {
            continue;
          }
          throw new Error(SERVER_FULL_MESSAGE);
        }

        if (!response.ok) {
          const msg =
            payload && 'message' in payload && typeof payload.message === 'string'
              ? payload.message
              : 'Gagal menganalisis foto. Silakan coba beberapa saat lagi.';
          throw new Error(msg);
        }

        if (
          !payload ||
          !('projects' in payload) ||
          !Array.isArray(payload.projects) ||
          !Array.isArray(payload.detectedMaterials)
        ) {
          throw new Error('Respons dari server tidak sesuai format yang diharapkan.');
        }

        finalPayload = payload;
        break;
      }

      if (finalPayload) {
        setResult(finalPayload);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Terjadi gangguan jaringan saat menghubungi server analisis.'
      );
    } finally {
      if (abortControllerRef.current === controller) {
        setIsLoading(false);
        setRetryStatusMessage(null);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1B2E20]">
      {/* Top Bar: 3-zone clean contract */}
      <header className="border-b border-[#E5ECE2] bg-[#FAF8F3]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-[#1B2E20] whitespace-nowrap shrink-0"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#466C4D] text-white">
              <Recycle className="h-4 w-4" aria-hidden="true" />
            </span>
            DaurSisa AI
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-6 text-sm font-medium text-[#4C6250] md:flex"
          >
            <a
              href="#workbench"
              className="transition-colors hover:text-[#1B2E20] whitespace-nowrap shrink-0"
            >
              Unggah Foto
            </a>
            <a
              href="#cara-kerja"
              className="transition-colors hover:text-[#1B2E20] whitespace-nowrap shrink-0"
            >
              Cara Kerja
            </a>
            <a
              href="#panduan-pilah"
              className="transition-colors hover:text-[#1B2E20] whitespace-nowrap shrink-0"
            >
              Panduan Pilah
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            {result ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-[#466C4D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#33533A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466C4D] whitespace-nowrap shrink-0"
              >
                Coba Foto Lain
              </button>
            ) : (
              <a
                href="#workbench"
                className="inline-flex min-h-[40px] items-center rounded-lg bg-[#466C4D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#33533A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466C4D] whitespace-nowrap shrink-0"
              >
                Mulai Analisis
              </a>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-8">
        {/* Editorial Header */}
        <section className="max-w-3xl">
          <h1 className="font-display text-4xl font-bold tracking-tight text-[#1B2E20] text-balance sm:text-5xl">
            DaurSisa AI
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#4C6250] sm:text-lg">
            Foto sampah atau barang bekas di rumahmu, ubah jadi pupuk organik dan kerajinan tangan bernilai guna.
          </p>
        </section>

        {/* Main Workbench: Photo Upload + Preferences */}
        <section
          id="workbench"
          ref={workbenchRef}
          aria-label="Formulir Analisis Sampah"
          className="mt-8 rounded-2xl border border-[#CCD9C7] bg-white p-5 sm:p-8"
        >
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left Column: Photo Upload / Camera */}
            <div className="lg:col-span-6">
              <PhotoUploadArea
                image={image}
                onImageChange={handleImageChange}
                onError={(msg) => setErrorMessage(msg)}
                disabled={isLoading}
              />
            </div>

            {/* Right Column: Preferences & Submit */}
            <div className="flex flex-col justify-between gap-6 lg:col-span-6">
              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="waste-focus"
                    className="block text-sm font-semibold text-[#1B2E20]"
                  >
                    Jenis Sampah / Fokus Pengolahan
                  </label>
                  <div className="relative mt-2">
                    <select
                      id="waste-focus"
                      value={focusType}
                      onChange={(e) => setFocusType(e.target.value as WasteFocus)}
                      disabled={isLoading}
                      className="min-h-[44px] w-full appearance-none rounded-xl border border-[#CCD9C7] bg-[#FAF8F3] px-4 py-2.5 pr-10 text-sm font-medium text-[#1B2E20] transition-colors focus:border-[#466C4D] focus:bg-white focus:outline-none disabled:opacity-60"
                    >
                      {WASTE_FOCUS_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#556B59]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="effort-level"
                    className="block text-sm font-semibold text-[#1B2E20]"
                  >
                    Tingkat Usaha &amp; Alat
                  </label>
                  <div className="relative mt-2">
                    <select
                      id="effort-level"
                      value={effortLevel}
                      onChange={(e) => setEffortLevel(e.target.value as EffortLevel)}
                      disabled={isLoading}
                      className="min-h-[44px] w-full appearance-none rounded-xl border border-[#CCD9C7] bg-[#FAF8F3] px-4 py-2.5 pr-10 text-sm font-medium text-[#1B2E20] transition-colors focus:border-[#466C4D] focus:bg-white focus:outline-none disabled:opacity-60"
                    >
                      {EFFORT_LEVEL_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#556B59]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="additional-notes"
                    className="block text-sm font-semibold text-[#1B2E20]"
                  >
                    Catatan Tambahan{' '}
                    <span className="font-normal text-[#6B7F6E]">(Opsional)</span>
                  </label>
                  <input
                    id="additional-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={isLoading}
                    maxLength={300}
                    placeholder="Contoh: Untuk anak SD, Lahan sempit / apartemen, Tanpa bahan kimia"
                    className="mt-2 min-h-[44px] w-full rounded-xl border border-[#CCD9C7] bg-[#FAF8F3] px-4 py-2.5 text-sm text-[#1B2E20] placeholder:text-[#7D9080] transition-colors focus:border-[#466C4D] focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[#6B7F6E]">Pilihan cepat:</span>
                    {QUICK_NOTES.map((snippet) => (
                      <button
                        key={snippet}
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleQuickNote(snippet)}
                        className="rounded-lg border border-[#DCE4D9] bg-[#F4F7F3] px-2.5 py-1 text-xs font-medium text-[#33533A] transition-colors hover:border-[#466C4D] hover:bg-[#E5ECE2] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466C4D] whitespace-nowrap shrink-0"
                      >
                        + {snippet}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-xl border border-[#F0C8B6] bg-[#FDF1EB] p-4 text-sm text-[#8F3512]"
                >
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#C85D32]" aria-hidden="true" />
                  <div className="flex-1 leading-relaxed">{errorMessage}</div>
                </div>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#C85D32] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#AE4B24] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85D32] whitespace-nowrap"
                >
                  <span>
                    {isLoading ? 'Sedang Menganalisis...' : 'Analisis & Cari Ide Olahan'}
                  </span>
                  {!isLoading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Scroll Anchor for Loading / Result */}
        <div ref={statusAnchorRef}>
          {isLoading && <AnalysisLoading statusMessage={retryStatusMessage} />}
          {!isLoading && result && (
            <ResultsSection result={result} onReset={handleReset} />
          )}
        </div>

        {/* Helpful Reference Sections */}
        <section id="cara-kerja" className="mt-16 border-t border-[#E5ECE2] pt-12">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#1B2E20]">
              Cara Kerja DaurSisa AI
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4C6250]">
              Langsung pakai tanpa perlu membuat akun. Tiga langkah singkat untuk mengubah sisa rumah tangga menjadi sesuatu yang bermanfaat.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-[#E5ECE2] bg-white p-6">
              <span className="font-mono text-xs font-medium text-[#466C4D] tabular-nums">
                01
              </span>
              <h3 className="mt-2 font-display text-lg font-semibold text-[#1B2E20]">
                Unggah atau Foto Barang Bekas
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4C6250]">
                Ambil foto sisa dapur, kulit buah, kardus, botol plastik, atau kaleng bekas dari kamera ponsel atau galeri.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5ECE2] bg-white p-6">
              <span className="font-mono text-xs font-medium text-[#466C4D] tabular-nums">
                02
              </span>
              <h3 className="mt-2 font-display text-lg font-semibold text-[#1B2E20]">
                Sesuaikan Alat &amp; Kebutuhan
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4C6250]">
                Pilih fokus pengolahan (pupuk organik atau kerajinan tangan), tingkat alat yang tersedia di rumah, dan catatan khusus.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5ECE2] bg-white p-6">
              <span className="font-mono text-xs font-medium text-[#466C4D] tabular-nums">
                03
              </span>
              <h3 className="mt-2 font-display text-lg font-semibold text-[#1B2E20]">
                Ikuti 3 Panduan Praktis
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4C6250]">
                Dapatkan daftar material terdeteksi, tips pemilahan agar bebas bau, dan tiga proyek langkah demi langkah yang siap dipraktikkan.
              </p>
            </div>
          </div>
        </section>

        <section id="panduan-pilah" className="mt-14 border-t border-[#E5ECE2] pt-12">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#1B2E20]">
              Panduan Singkat Pemilahan di Rumah
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4C6250]">
              Memilah sejak dari dapur menjaga bahan anorganik tetap bersih dan memudahkan pengomposan organik.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-[#CCD9C7] bg-[#F4F7F3] p-6">
              <div className="flex items-center gap-2 text-[#1E4F2C]">
                <Leaf className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold">Organik (Hijau)</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#2C4231]">
                Sisa sayur, kulit buah, ampas kopi/teh, dan daun kering. Cocok untuk kompos Takakura, biopori, atau ekoenzim.
              </p>
            </div>

            <div className="rounded-2xl border border-[#F0C8B6] bg-[#FDF1EB] p-6">
              <div className="flex items-center gap-2 text-[#9A3B16]">
                <Package className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold">Anorganik (Terakota)</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#6E2B11]">
                Botol PET, kardus, wadah kaca, kaleng, dan kain perca. Bilas dan keringkan sebelum dijadikan pot, organizer, atau kerajinan.
              </p>
            </div>

            <div className="rounded-2xl border border-[#EED192] bg-[#FEF4DE] p-6">
              <div className="flex items-center gap-2 text-[#854D0E]">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold">B3 / Khusus (Kuning)</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#6B3E0B]">
                Baterai bekas, lampu neon, obat kedaluwarsa, dan kaleng aerosol. Simpan terpisah dan serahkan ke bank sampah atau dropbox B3.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5ECE2] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#556B59] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-medium text-[#1B2E20]">
            <Sprout className="h-4 w-4 text-[#466C4D]" aria-hidden="true" />
            <span>DaurSisa AI — Pengolahan Sisa Rumah Tangga</span>
          </div>
          <p>
            Selalu utamakan keamanan alat tajam dan kebersihan bahan sebelum memulai proyek.
          </p>
        </div>
      </footer>
    </div>
  );
}
