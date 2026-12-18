// Сигнал 7-Б. Фон, панели и акценты совпадают с браузерной игрой.
export const colors = {
  background: '#0b1419',
  panel: '#132129',
  raised: '#1b2c35',
  line: '#31444e',
  edge: '#415965',
  obscured: '#324652',
  text: '#f7f4e8',
  muted: '#adc0c7',
  soft: '#cedce0',
  bright: '#fff4d9',
  amber: '#ffbf4a',
  good: '#7bdcc6',
  bad: '#ff866f',
  onAccent: '#121c21',
};

export const fonts = {
  display: 'RussoOne',
  type: 'PTMono_400Regular',
  body: 'GolosText',
  bold: 'PTSans_700Bold',
};

export const backgroundGradient = ['#10222e', colors.background, colors.background] as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

// Те же портреты, что и в веб-клиенте. Идентификаторы игроков не меняются.
export const images = {
  door: require('../server/public/door.webp'),
  inside: require('../server/public/inside.webp'),
  dawn: require('../server/public/dawn.webp'),
  worlds: [
    require('../server/public/world0.webp'),
    require('../server/public/world1.webp'),
    require('../server/public/world2.webp'),
    require('../server/public/world3.webp'),
    require('../server/public/world4.webp'),
    require('../server/public/world5.webp'),
    require('../server/public/world6.webp'),
    require('../server/public/world7.webp'),
  ],
  photos: {
    m: [
      require('../server/public/p1.webp'),
      require('../server/public/p3.webp'),
      require('../server/public/p4.webp'),
      require('../server/public/p6.webp'),
      require('../server/public/p9.webp'),
      require('../server/public/p11.webp'),
    ],
    f: [
      require('../server/public/p0.webp'),
      require('../server/public/p2.webp'),
      require('../server/public/p5.webp'),
      require('../server/public/p7.webp'),
      require('../server/public/p8.webp'),
      require('../server/public/p10.webp'),
    ],
  },
};

export function hashIndex(key: string, n: number): number {
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (h * 17 + key.charCodeAt(i)) | 0;
  return Math.abs(h) % n;
}
