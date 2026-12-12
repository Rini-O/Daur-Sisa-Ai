import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import type { AnalysisResponse, AnalyzeRequestPayload } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    detectedMaterials: {
      type: Type.ARRAY,
      description: 'Daftar material atau benda sampah yang terdeteksi di dalam foto.',
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: 'Nama singkat dan jelas material atau benda dalam bahasa Indonesia, misalnya "Botol Plastik PET", "Kulit Pisang", "Kardus Bekas".',
          },
          category: {
            type: Type.STRING,
            description: 'Kategori sampah: harus tepat salah satu dari "Organik", "Anorganik", atau "B3 / Khusus".',
            enum: ['Organik', 'Anorganik', 'B3 / Khusus'],
          },
        },
        required: ['name', 'category'],
      },
    },
    sortingTip: {
      type: Type.STRING,
      description: 'Satu tips singkat, praktis, dan ramah lingkungan tentang cara membersihkan, memilah, atau menyimpan material dari foto sebelum diolah agar tidak berbau atau mencemari lingkungan.',
    },
    projects: {
      type: Type.ARRAY,
      description: 'Tepat 3 rekomendasi proyek daur ulang atau pengolahan sampah yang realistis, kreatif, dan sesuai preferensi pengguna.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Nama proyek daur ulang yang menarik dan jelas (contoh: Pupuk Kompos Takakura, Pot Tanaman Botol Plastik, Ekoenzim Kulit Buah).',
          },
          category: {
            type: Type.STRING,
            description: 'Kategori hasil proyek: harus tepat "Pupuk / Kompos" atau "Kerajinan Tangan".',
            enum: ['Pupuk / Kompos', 'Kerajinan Tangan'],
          },
          estimatedTime: {
            type: Type.STRING,
            description: 'Estimasi waktu pengerjaan yang realistis (contoh: "20–30 menit" atau "15 menit persiapan, 3 bulan fermentasi").',
          },
          difficulty: {
            type: Type.STRING,
            description: 'Tingkat kesulitan proyek (contoh: "Mudah", "Sedang", atau "Kreatif").',
          },
          materialsFromPhoto: {
            type: Type.ARRAY,
            description: 'Daftar material dari foto yang dipakai dalam proyek ini.',
            items: { type: Type.STRING },
          },
          extraToolsAndMaterials: {
            type: Type.ARRAY,
            description: 'Alat dan bahan tambahan minimal yang mudah ditemukan di rumah (contoh: "Gunting", "Lem tembak", "Gula merah", "Tanah gembur").',
            items: { type: Type.STRING },
          },
          steps: {
            type: Type.ARRAY,
            description: 'Langkah-langkah pembuatan yang berurutan, jelas, aman, dan mudah diikuti dari awal hingga selesai.',
            items: { type: Type.STRING },
          },
        },
        required: [
          'title',
          'category',
          'estimatedTime',
          'difficulty',
          'materialsFromPhoto',
          'extraToolsAndMaterials',
          'steps',
        ],
      },
    },
  },
  required: ['detectedMaterials', 'sortingTip', 'projects'],
};

function isServiceUnavailableError(err: unknown): boolean {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();
  const status = (err as { status?: number; code?: number })?.status ?? (err as { code?: number })?.code;
  return (
    status === 503 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('service unavailable')
  );
}

function sanitizeApiError(err: unknown): { status: number; message: string; code: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (isServiceUnavailableError(err)) {
    return {
      status: 503,
      code: 'SERVER_BUSY',
      message:
        'Server AI sedang penuh saat ini, silakan tunggu 10 detik lalu klik tombol analisis lagi.',
    };
  }

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return {
      status: 401,
      code: 'API_KEY_INVALID',
      message:
        'API key Gemini tidak valid atau belum memiliki izin. Periksa pengaturan GEMINI_API_KEY di panel Settings > Secrets.',
    };
  }

  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message:
        'Kuota permintaan API Gemini sedang penuh untuk sementara. Silakan tunggu beberapa saat lalu coba lagi.',
    };
  }

  if (lower.includes('unable to process input image') || lower.includes('invalid image')) {
    return {
      status: 400,
      code: 'INVALID_IMAGE',
      message:
        'Gambar tidak dapat diproses oleh AI. Pastikan file berupa foto JPG, PNG, atau WebP yang jelas dan tidak rusak.',
    };
  }

  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message:
        'Model AI yang diminta tidak tersedia atau belum didukung pada endpoint ini. Silakan coba lagi atau periksa konfigurasi model.',
    };
  }

  return {
    status: 500,
    code: 'ANALYSIS_FAILED',
    message:
      'Terjadi kendala saat menganalisis foto. Silakan periksa koneksi atau coba unggah ulang foto yang lebih terang.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        message:
          'GEMINI_API_KEY belum dikonfigurasi pada server. Tambahkan GEMINI_API_KEY di panel Settings > Secrets untuk mengaktifkan analisis AI.',
      });
      return;
    }

    const body = req.body as Partial<AnalyzeRequestPayload> | undefined;
    if (!body || typeof body.imageBase64 !== 'string' || typeof body.mimeType !== 'string') {
      res.status(400).json({
        code: 'BAD_REQUEST',
        message: 'Data gambar tidak lengkap. Silakan unggah foto terlebih dahulu.',
      });
      return;
    }

    const normalizedMime = body.mimeType.toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      res.status(400).json({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'Format gambar tidak didukung. Gunakan foto JPG, PNG, atau WebP.',
      });
      return;
    }

    const cleanBase64 = body.imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    if (cleanBase64.length < 100) {
      res.status(400).json({
        code: 'INVALID_IMAGE',
        message: 'File gambar tampak kosong atau rusak. Coba pilih foto lain.',
      });
      return;
    }

    const focusType = body.focusType || 'Deteksi Otomatis (Semua)';
    const effortLevel = body.effortLevel || 'Sederhana (Alat Rumah Tangga)';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : '';

    const systemInstruction = [
      'Anda adalah asisten ahli pengelolaan sampah rumah tangga, pengomposan organik, dan kerajinan upcycle di Indonesia bernama DaurSisa AI.',
      'Tugas Anda adalah menganalisis foto sampah atau barang bekas yang dikirim pengguna, mengidentifikasi materialnya secara akurat, memberi satu tips pemilahan/penyimpanan yang aman dan higienis, lalu merancang TEPAT 3 rekomendasi proyek daur ulang yang praktis, kreatif, bernilai guna, dan aman.',
      'Gunakan Bahasa Indonesia yang ramah, jelas, ringkas, dan mudah dipraktikkan di rumah tangga Indonesia.',
      'Jika dalam foto terlihat bahan berbahaya/B3 (seperti baterai, lampu neon, pecahan kaca tajam, atau botol kimia keras), kategorikan sebagai "B3 / Khusus" dan JANGAN rekomendasikan proyek kerajinan berbahaya dengan bahan tersebut—fokuslah pada material lain yang aman atau berikan langkah penanganan aman.',
      'Jika foto tidak mengandung sampah atau barang bekas yang jelas (misalnya foto kosong/blur total), tetap berikan respons terstruktur terbaik berdasarkan objek yang terlihat dan cantumkan saran di tips pemilahan.',
    ].join('\n');

    const userPrompt = [
      'Analisis foto sampah atau barang bekas terlampir dan berikan output JSON terstruktur.',
      '',
      'Preferensi Pengguna:',
      `- Jenis Sampah / Fokus Pengolahan: ${focusType}`,
      `- Tingkat Usaha & Alat: ${effortLevel}`,
      notes ? `- Catatan Tambahan: ${notes}` : '- Catatan Tambahan: Tidak ada',
      '',
      'Aturan Tambahan:',
      '1. Selalu hasilkan tepat 3 objek dalam array "projects".',
      '2. Pastikan proyek benar-benar memanfaatkan material yang terlihat di foto dan mematuhi catatan tambahan pengguna (misalnya ramah anak SD, cocok untuk apartemen/lahan sempit, atau tanpa bahan kimia).',
      '3. Jika pengguna memilih fokus "Sampah Organik (Pupuk / Kompos)", prioritaskan proyek pupuk/kompos/ekoenzim bila bahan organik tersedia di foto. Jika memilih "Sampah Anorganik (Kerajinan / Upcycle)", prioritaskan proyek kerajinan/upcycle bila bahan anorganik tersedia.',
      '4. Langkah pembuatan harus jelas, urut, dan praktis (minimal 4 langkah per proyek).',
    ].join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime,
                data: cleanBase64,
              },
            },
            { text: userPrompt },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: analysisSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Model returned empty response');
      }

      const parsed = JSON.parse(rawText) as AnalysisResponse;
      if (
        !Array.isArray(parsed.detectedMaterials) ||
        typeof parsed.sortingTip !== 'string' ||
        !Array.isArray(parsed.projects)
      ) {
        throw new Error('Malformed structured JSON response');
      }

      res.json({
        detectedMaterials: parsed.detectedMaterials,
        sortingTip: parsed.sortingTip,
        projects: parsed.projects.slice(0, 3),
      });
    } catch (err) {
      console.error('[DaurSisa AI] Gemini analysis error:', err);
      const { status, message, code } = sanitizeApiError(err);
      res.status(status).json({ code, message });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DaurSisa AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
