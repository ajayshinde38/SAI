import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  TIME_SLOTS,
  computeSolarState,
  getFractionalHour,
  getTimePeriodMeta,
} from '../utils/sky';

const AmbientContext = createContext(null);

export function AmbientProvider({ children }) {
  const [timeSlotIdx, setTimeSlotIdx] = useState(null);
  const [manualAurora, setManualAurora] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).has('testAurora');
  });
  const [autoAurora, setAutoAurora] = useState(false);
  const [weatherState, setWeatherState] = useState('clear');
  const [chatMode, setChatMode] = useState('sai');
  const [healingChakra, setHealingChakra] = useState('heart');
  const [liveHour, setLiveHour] = useState(() => getFractionalHour(new Date()));

  const currentSlot = timeSlotIdx !== null ? TIME_SLOTS[timeSlotIdx] : null;
  const effectiveHour = currentSlot ? currentSlot.hour : liveHour;
  const isNightPeriod = effectiveHour >= 21 || effectiveHour < 5;

  useEffect(() => {
    const skyTimer = setInterval(() => setLiveHour(getFractionalHour(new Date())), 15_000);
    return () => clearInterval(skyTimer);
  }, []);

  useEffect(() => {
    if (!isNightPeriod) {
      setAutoAurora(false);
      return undefined;
    }
    const delayMs = 300_000 + Math.floor(Math.random() * 120_000);
    const auroraTimer = setTimeout(() => setAutoAurora(true), delayMs);
    return () => clearTimeout(auroraTimer);
  }, [isNightPeriod]);

  const auroraActive = manualAurora || (autoAurora && isNightPeriod);

  const solarState = useMemo(
    () => computeSolarState(effectiveHour, 6, 19, auroraActive),
    [effectiveHour, auroraActive]
  );

  const periodMeta = getTimePeriodMeta(solarState.fractionalHour);
  const activePeriodLabel = currentSlot ? currentSlot.label : periodMeta.label;
  const activePeriodIcon = currentSlot ? currentSlot.icon : periodMeta.icon;

  const toggleAurora = useCallback(() => {
    setManualAurora((prev) => {
      const next = !prev;
      if (!next) setAutoAurora(false);
      return next;
    });
  }, []);

  const cycleTimeSlot = useCallback(() => {
    setTimeSlotIdx((prev) => {
      if (prev === null) return 0;
      if (prev + 1 >= TIME_SLOTS.length) return null;
      return prev + 1;
    });
  }, []);

  const toggleChatMode = useCallback(() => {
    setChatMode((prev) => (prev === 'sai' ? 'twin' : 'sai'));
  }, []);

  const value = useMemo(
    () => ({
      solarState,
      auroraActive,
      manualAurora,
      toggleAurora,
      currentSlot,
      activePeriodIcon,
      activePeriodLabel,
      cycleTimeSlot,
      weatherState,
      setWeatherState,
      chatMode,
      setChatMode,
      toggleChatMode,
      healingChakra,
      setHealingChakra,
    }),
    [
      solarState,
      auroraActive,
      manualAurora,
      toggleAurora,
      currentSlot,
      activePeriodIcon,
      activePeriodLabel,
      cycleTimeSlot,
      weatherState,
      chatMode,
      toggleChatMode,
      healingChakra,
    ]
  );

  return <AmbientContext.Provider value={value}>{children}</AmbientContext.Provider>;
}

export function useAmbient() {
  return useContext(AmbientContext);
}
