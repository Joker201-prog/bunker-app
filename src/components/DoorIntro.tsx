import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SvgXml } from 'react-native-svg';
import { latch, shutter } from '../ui/hatch';
import { DUR, useReduceMotion } from '../ui/motion';
import { Pressable, useMotionValue } from '../ui/anim';

const left = shutter('left');
const right = shutter('right');

/** Замок, свет из шва и раздвижные створки идут по общей шкале времени. */
export function DoorIntro({ onDone }: { onDone: () => void }) {
  const { width } = useWindowDimensions();
  const t = useMotionValue(0);
  const still = useReduceMotion();
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (still) { done.current(); return; }
    const motion = Animated.timing(t, {
      toValue: 1, duration: DUR.door, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    });
    motion.start(({ finished }) => { if (finished) done.current(); });
    return () => motion.stop();
  }, [t, still]);

  if (still) return null;
  const size = Math.min(width * .36, 204);
  const offset = (side: number) => t.interpolate({
    inputRange: [0, .43, .48, .51, .61, .78, .9, 1],
    outputRange: [0, 0, .02, .014, .16, .87, 1.02, 1.02].map(n => n * side * (width / 2 + 2)),
  });
  const fade = t.interpolate({ inputRange: [0, .12, .44, .55, 1], outputRange: [0, 1, 1, 0, 0] });
  const scale = t.interpolate({ inputRange: [0, .34, .44, .55, 1], outputRange: [.83, 1, 1, .78, .78] });
  const rotate = t.interpolate({ inputRange: [0, .34, .38, 1], outputRange: ['-67deg', '4deg', '0deg', '0deg'] });
  const light = t.interpolate({ inputRange: [0, .24, .48, .7, 1], outputRange: [0, 0, 1, .55, 0] });
  const spread = t.interpolate({ inputRange: [0, .48, .7, 1], outputRange: [.1, .46, 4, 7] });
  return <Pressable accessibilityRole="button" accessibilityLabel="Пропустить заставку" onPress={onDone} style={styles.root}>
    <View pointerEvents="none" style={styles.center}>
      <Animated.View style={[styles.half, { left: 0, transform: [{ translateX: offset(-1) }] }]}>
        <SvgXml xml={left} width="100%" height="100%"/>
      </Animated.View>
      <Animated.View style={[styles.half, { right: 0, transform: [{ translateX: offset(1) }, { scaleX: -1 }] }]}>
        <SvgXml xml={right} width="100%" height="100%"/>
      </Animated.View>
      <Animated.View style={[styles.seam, { opacity: light, transform: [{ scaleX: spread }] }]}>
        <LinearGradient style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          colors={['#ffb32600', '#ffb326aa', '#fff6d9', '#ffb326aa', '#ffb32600']} locations={[0, .47, .5, .53, 1]}/>
      </Animated.View>
      <Animated.View style={{ opacity: fade, transform: [{ rotate }, { scale }] }}>
        <SvgXml xml={latch} width={size} height={size}/>
      </Animated.View>
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  half: { position: 'absolute', width: '50.1%', height: '100%' },
  seam: { position: 'absolute', height: '100%', width: '21%' },
});
