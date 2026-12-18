import React, { useMemo } from 'react';
import { Animated, Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { colors, images } from '../theme';
import { useCue } from '../ui/anim';

// Контуры «Сигнала 7-Б» из server/public/icons.svg и ubezhishe.svg.
const paths = {
  archive: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
  back: 'M19 12H5m6-6-6 6 6 6',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  bot: 'M5 7h14l2 2v9l-2 2H5l-2-2V9ZM12 7V3m-1 0h2M8 12v2m8-2v2m-6 3h4M1 12v3m22-3v3',
  cards: 'M6 17 2 6l12-4 1 3M8 7h13v15H8zM12 11h5m-5 4h3',
  check: 'm4 12 5 5L20 6',
  clock: 'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 1.5h6M12 8v5l3 2M18.5 6.5 21 4',
  close: 'M5 5l14 14M19 5 5 19',
  crown: 'M3 6l5 4 4-6 4 6 5-4-2 11H5Zm2 14h14',
  dossier: 'M3 5h18v15H3ZM7 10a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0ZM6 16q3-5 6 0m2-6h4m-4 4h3',
  down: 'm6 9 6 6 6-6',
  edit: 'm4 16 12-12 4 4L8 20H4Z M13 7l4 4m-5 9h8',
  enter: 'M13 4h7v16h-7M3 12h12m-5-5 5 5-5 5',
  exit: 'M10 4H4v16h6m-2-8h13m-5-5 5 5-5 5',
  eye: 'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20Z',
  house: 'm3 11 9-8 9 8v9h-6v-6H9v6H3Z',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6M12 7v.3',
  list: 'M9 5h12M9 12h12M9 19h12M3 5h1m-1 7h1m-1 7h1',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  menu: 'M4 6h16M4 12h16M4 18h16',
  note: 'M5 4h14v12l-5 5H5Zm8 17v-6h6M8 8h7M8 12h4',
  people: 'M13 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM2 20v-1q0-5 7.5-5t7.5 5v1m-1-15q5 3 0 6m2 3q4 1 4 5v1',
  play: 'M7 3v18l14-9Z',
  plus: 'M4 12h16M12 4v16',
  radio: 'M9 21 12 11l3 10m-5-3h4M8 7Q5 10 8 13m8-6q3 3 0 6M5 4Q0 10 5 16M19 4q5 6 0 12m-7-7v1',
  right: 'M5 12h14m-6-6 6 6-6 6',
  search: 'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5',
  special: 'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6Z',
  seat: 'M6 13V6q0-3 3-3h6q3 0 3 3v7M3 10l1 7h16l1-7M6 17v4m12-4v4M5 13h14',
  send: 'M3 4l19 8-19 8 3-8Zm3 8h10',
  timer: 'M6 3h12M6 21h12M7 3v3c0 3 3 4 5 6-2 2-5 3-5 6v3m10-18v3c0 3-3 4-5 6 2 2 5 3 5 6v3',
  vote: 'M8 3h8v10H8ZM5 11l-3 5h20l-3-5M2 16v5h20v-5M11 7h2',
  warn: 'M12 3 1.7 21h20.6L12 3ZM12 10v4m0 3v.2',
  wifi: 'M2 8q10-9 20 0M5 12q7-6 14 0m-11 4q4-3 8 0m-4 4v-.25',
};

export type SymbolName = keyof typeof paths;

export function SymbolIcon({ name, color = colors.text, size = 21 }: { name: SymbolName; color?: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
    <Path d={paths[name]}/>
  </Svg>;
}

export function Mark() {
  return <Svg width={25} height={25} viewBox="0 0 36 36" fill={colors.amber}>
    <Path d="M1 27 15.4 3H21L6.5 27ZM10 27l12.5-21L35 27h-6L22.5 16 16 27ZM1 30h34v3H1z"/>
  </Svg>;
}

export function Wordmark({ width }: { width: number }) {
  return <View accessibilityRole="header" accessible accessibilityLabel="Убежище">
    <Svg width={width} height={width * 62 / 356} viewBox="0 0 356 62" fill={colors.bright}>
      <Path fillRule="evenodd" d="M0 1h14l6 23h2l5-23h14L27 48l-8 8H5V44h10l1-4H11L0 1ZM45 1h38v12H59v8h17l8 7v20l-8 8H45Zm14 31v12h11V32ZM90 1h36v12h-22v9h18v11h-18v11h22v12H90ZM130 1h15l8 21h4V1h14v21h4l8-21h15l-11 26 12 29h-15l-9-23h-4v23h-14V33h-4l-9 23h-15l12-29ZM203 1h13v30l12-30h14v55h-13V26l-12 30h-14ZM248 1h13v43h8V1h13v43h8V1h13v43h5v18h-12v-6h-48ZM314 1h40v12h-26v9h21v11h-21v11h26v12h-40Z"/>
    </Svg>
  </View>;
}

// Отдельный слой заполняет весь фон, в том числе отступы вокруг текста на Android.
export function Panorama({ source }: { source: ImageSourcePropType }) {
  const progress = useCue(0, 600);
  const scale = useMemo(() => progress.interpolate({
    inputRange: [0, 1], outputRange: [1.055, 1],
  }), [progress]);
  return (
    <View style={styles.panorama} pointerEvents="none">
      <Animated.Image source={source} resizeMode="cover" fadeDuration={0}
        style={[styles.image, { transform: [{ scale }] }]} />
    </View>
  );
}

export function Cover() {
  const light = useCue(0, 2600);
  const opacity = light.interpolate({ inputRange: [0, .65, .85, 1], outputRange: [0, .26, .09, 0] });
  return <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <Image source={images.door} resizeMode="cover" style={styles.image} fadeDuration={0}/>
    <Animated.View style={[styles.warm, { opacity }]}/>
    <LinearGradient colors={['rgba(6,16,24,.94)', 'rgba(6,16,24,0)', 'rgba(11,20,25,0)', colors.background]}
      locations={[0, .29, .53, .99]} style={StyleSheet.absoluteFill}/>
  </View>;
}

const styles = StyleSheet.create({
  panorama: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  warm: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.amber },
});
