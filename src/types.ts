export type WasteFocus =
  | 'Deteksi Otomatis (Semua)'
  | 'Sampah Organik (Pupuk / Kompos)'
  | 'Sampah Anorganik (Kerajinan / Upcycle)';

export type EffortLevel =
  | 'Sederhana (Alat Rumah Tangga)'
  | 'Menengah (Perlu Alat Potong/Lem)'
  | 'Proyek Kreatif / Kompos Rutin';

export type MaterialCategory = 'Organik' | 'Anorganik' | 'B3 / Khusus';

export interface DetectedMaterial {
  name: string;
  category: MaterialCategory;
}

export type ProjectCategory = 'Pupuk / Kompos' | 'Kerajinan Tangan';

export interface RecyclingProject {
  title: string;
  category: ProjectCategory;
  estimatedTime: string;
  difficulty: string;
  materialsFromPhoto: string[];
  extraToolsAndMaterials: string[];
  steps: string[];
}

export interface AnalysisResponse {
  detectedMaterials: DetectedMaterial[];
  sortingTip: string;
  projects: RecyclingProject[];
}

export interface AnalyzeRequestPayload {
  imageBase64: string;
  mimeType: string;
  focusType: WasteFocus;
  effortLevel: EffortLevel;
  notes?: string;
}
