export interface CoverPreset {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  defaultBgColor: string;
  defaultTextColor: string;
  defaultAccentColor: string;
  defaultTextPosition: 'top' | 'center' | 'bottom';
  defaultScrimOpacity: number;
}

export const HERO_STUDIO_IMAGE = '/src/assets/images/hero_editorial_studio_1797841642127.jpg';

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'studio-notebook',
    name: 'Meja & Catatan',
    description: 'Buku terbuka, pena metal, dan sticky notes di atas meja batu terang.',
    imageUrl: '/src/assets/images/cover_studio_notebook_1797841640735.jpg',
    defaultBgColor: '#D2E1D9',
    defaultTextColor: '#0A261D',
    defaultAccentColor: '#B8862D',
    defaultTextPosition: 'top',
    defaultScrimOpacity: 12,
  },
  {
    id: 'dark-editorial',
    name: 'Malam & Kuningan',
    description: 'Buku hitam matte, pena perak, dan pembatas kuningan di atas meja gelap.',
    imageUrl: '/src/assets/images/cover_dark_editorial_1797841640971.jpg',
    defaultBgColor: '#092119',
    defaultTextColor: '#F4F8F6',
    defaultAccentColor: '#D4A84F',
    defaultTextPosition: 'top',
    defaultScrimOpacity: 24,
  },
  {
    id: 'geometric-ceramic',
    name: 'Blok Geometris',
    description: 'Susunan balok arsitektural dan kertas lipat berbayang tegas.',
    imageUrl: '/src/assets/images/cover_geometric_ceramic_1797841639104.jpg',
    defaultBgColor: '#103328',
    defaultTextColor: '#F4F8F6',
    defaultAccentColor: '#DFB866',
    defaultTextPosition: 'top',
    defaultScrimOpacity: 30,
  },
  {
    id: 'layered-paper',
    name: 'Lapisan Kertas',
    description: 'Tekstur kertas diagonal putih, perak, dan slate minimalis.',
    imageUrl: '/src/assets/images/cover_layered_paper_1797841642479.jpg',
    defaultBgColor: '#E5EFEA',
    defaultTextColor: '#0A261D',
    defaultAccentColor: '#065F46',
    defaultTextPosition: 'top',
    defaultScrimOpacity: 10,
  },
  {
    id: 'minimal-flatlay',
    name: 'Flatlay Arsitek',
    description: 'Kartu indeks rapi, penggaris grafit, pena gelap, dan pesawat kertas.',
    imageUrl: '/src/assets/images/cover_minimal_flatlay_1797841643002.jpg',
    defaultBgColor: '#B8CFC4',
    defaultTextColor: '#0A261D',
    defaultAccentColor: '#065F46',
    defaultTextPosition: 'top',
    defaultScrimOpacity: 15,
  },
];

export function getPresetById(id: string): CoverPreset {
  return COVER_PRESETS.find((p) => p.id === id) || COVER_PRESETS[0];
}
