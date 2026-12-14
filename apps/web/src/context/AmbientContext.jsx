import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  TIME_SLOTS,
  computeSolarState,
  getFractionalHour,
  getTimePeriodMeta,
} from '../utils/sky';

const AmbientContext = createContext(null);

export const LOCAL_SAI_GREETING =
  'Namaste _/\\_, I am SAI — here to enrich your personal "i" — Insights as you move from Point A to Point B.';

export const TWIN_GREETING =
  "Hello! I'm your Digital Twin — here to replicate your work consciousness and incorporate your qualitative insights into quantitative work — so that you have more mental space and time.";

function createDefaultThreads() {
  return {
    sai: {
      sessionId: null,
      messages: [{ id: 'local-greeting', role: 'assistant', content: LOCAL_SAI_GREETING, status: 'complete' }],
    },
    twin: {
      sessionId: null,
      messages: [{ id: 'twin-greeting', role: 'assistant', content: TWIN_GREETING, status: 'complete' }],
    },
  };
}

export function AmbientProvider({ children }) {
  const [timeSlotIdx, setTimeSlotIdx] = useState(null);
  const [manualAurora, setManualAurora] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).has('testAurora');
  });
  const [autoAurora, setAutoAurora] = useState(false);
  const [weatherState, setWeatherState] = useState('clear');
  const [chatMode, setChatMode] = useState('sai');
  const [threads, setThreads] = useState(createDefaultThreads);
  const [streamingByMode, setStreamingByMode] = useState({ sai: false, twin: false });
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

  const setThreadSessionId = useCallback((modeKey, sid) => {
    setThreads((prev) => ({
      ...prev,
      [modeKey]: { ...prev[modeKey], sessionId: sid },
    }));
  }, []);

  const setThreadMessages = useCallback((modeKey, updater) => {
    setThreads((prev) => {
      const curr = prev[modeKey].messages;
      const next = typeof updater === 'function' ? updater(curr) : updater;
      return {
        ...prev,
        [modeKey]: { ...prev[modeKey], messages: next },
      };
    });
  }, []);

  const setStreamingForMode = useCallback((modeKey, active) => {
    setStreamingByMode((prev) => (prev[modeKey] === active ? prev : { ...prev, [modeKey]: active }));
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
      threads,
      setThreadSessionId,
      setThreadMessages,
      streamingByMode,
      setStreamingForMode,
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
      threads,
      setThreadSessionId,
      setThreadMessages,
      streamingByMode,
      setStreamingForMode,
      healingChakra,
    ]
  );

  return <AmbientContext.Provider value={value}>{children}</AmbientContext.Provider>;
}

export function useAmbient() {
  return useContext(AmbientContext);
}
