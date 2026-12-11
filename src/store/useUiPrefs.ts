import { create } from 'zustand';

interface Prefs {
  unit: 'm' | 'cm';
  setUnit: (u: 'm' | 'cm') => void;
}

export const useUiPrefs = create<Prefs>((set) => ({
  unit: 'm',
  setUnit: (unit) => set({ unit }),
}));
