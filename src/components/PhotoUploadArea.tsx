import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RefreshCw, Trash2, X } from 'lucide-react';
import { processImageDataUrl, processImageFile, type ProcessedImage } from '../utils/imageUtils';

interface PhotoUploadAreaProps {
  image: ProcessedImage | null;
  onImageChange: (image: ProcessedImage | null) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

export function PhotoUploadArea({
  image,
  onImageChange,
  onError,
  disabled = false,
}: PhotoUploadAreaProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [isCameraOpen]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setIsProcessing(true);
    try {
      const processed = await processImageFile(file);
      onImageChange(processed);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memproses foto yang diunggah.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenCamera = async () => {
    if (disabled) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraFallbackInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraOpen(true);
    } catch {
      // Fallback to native file/camera picker if browser camera permission is blocked
      cameraFallbackInputRef.current?.click();
    }
  };

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCameraStream();

    setIsProcessing(true);
    try {
      const processed = await processImageDataUrl(dataUrl, 'image/jpeg');
      onImageChange(processed);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengambil foto dari kamera.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-[#1B2E20]">
          Foto Sampah atau Barang Bekas
        </span>
        <span className="text-xs text-[#556B59]">JPG, PNG, atau WebP</span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
        disabled={disabled}
      />

      <input
        ref={cameraFallbackInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
        disabled={disabled}
      />

      {isCameraOpen ? (
        <div className="relative overflow-hidden rounded-xl border border-[#CCD9C7] bg-[#1B2E20]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-72 w-full object-cover sm:h-80"
          />
          <div className="flex items-center justify-between gap-3 bg-[#1B2E20]/90 px-4 py-3 text-white">
            <button
              type="button"
              onClick={stopCameraStream}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/25 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Batal
            </button>
            <button
              type="button"
              onClick={() => void handleCaptureFrame()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#C85D32] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#AE4B24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Ambil Foto
            </button>
          </div>
        </div>
      ) : image ? (
        <div className="overflow-hidden rounded-xl border border-[#CCD9C7] bg-[#F4F7F3]">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EAE5DA]">
            <img
              src={image.previewUrl}
              alt="Pratinjau foto sampah atau barang bekas yang diunggah"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#CCD9C7] bg-white px-4 py-3">
            <div className="text-xs text-[#4C6250] tabular-nums">
              <span>{image.width} × {image.height} px</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{image.sizeLabel}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#CCD9C7] bg-white px-3 py-1.5 text-xs font-medium text-[#1B2E20] transition-colors hover:bg-[#F4F7F3] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466C4D] whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Ganti Foto
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onImageChange(null)}
                aria-label="Hapus foto"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E5D5CC] bg-white px-3 py-1.5 text-xs font-medium text-[#9A3B16] transition-colors hover:bg-[#FDF3EE] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85D32] whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex min-h-[290px] flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
            isDragging
              ? 'border-[#466C4D] bg-[#E5ECE2]/60'
              : 'border-[#C5D4C0] bg-[#F4F7F3]/70 hover:border-[#7B9B7E]'
          }`}
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-[#CCD9C7] bg-white text-[#466C4D]">
            <ImagePlus className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#1B2E20]">
            {isProcessing ? 'Memproses gambar...' : 'Tarik & lepas foto ke sini'}
          </p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#556B59]">
            Foto sisa sayur, kulit buah, botol plastik, kardus, atau kaleng bekas di tempat terang agar mudah terdeteksi.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={disabled || isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#466C4D] bg-[#466C4D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#33533A] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466C4D] whitespace-nowrap shrink-0"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              Pilih File Foto
            </button>
            <button
              type="button"
              disabled={disabled || isProcessing}
              onClick={() => void handleOpenCamera()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CCD9C7] bg-white px-4 py-2 text-xs font-semibold text-[#1B2E20] transition-colors hover:bg-[#E5ECE2]/50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466C4D] whitespace-nowrap shrink-0"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Ambil dari Kamera
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
