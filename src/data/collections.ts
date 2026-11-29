import { ASSETS } from '@/config/assets';
import type { Collection } from '@/types/product';

export const COLLECTIONS: Collection[] = [
  {
    id: 'collaboration',
    slug: 'colaboracion',
    name: 'CHAVA HATS × AFE HATS',
    tagline: 'Unión y amistad. Dos mundos bajo una misma visión.',
    image: ASSETS.collections.collaboration,
  },
  {
    id: 'chava',
    slug: 'chava-hats',
    name: 'CHAVA HATS',
    tagline: 'Autenticidad urbana, actitud callejera y carácter propio.',
    image: ASSETS.collections.chava,
    logo: ASSETS.logos.chava,
  },
  {
    id: 'afe',
    slug: 'afe-hats',
    name: 'AFE HATS',
    tagline: 'Fuerza, elegancia y precisión en acabado metálico.',
    image: ASSETS.collections.afe,
    logo: ASSETS.logos.afe,
  },
];
