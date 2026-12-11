import { lazy, Suspense, useEffect } from 'react';
import { PlanCanvas } from './canvas/PlanCanvas';
import { TopBar } from './ui/TopBar';
import { LeftToolbar } from './ui/LeftToolbar';
import { Inspector } from './ui/Inspector';
import { StatusBar } from './ui/StatusBar';
import { useUiStore } from './store/useUiStore';
import { useShortcuts } from './ui/useShortcuts';
import { fitToContent } from './utils/view';

const Scene3D = lazy(() => import('./view3d/Scene3D').then((m) => ({ default: m.Scene3D })));

export default function App() {
  const mode = useUiStore((s) => s.mode);
  useShortcuts();
  useEffect(() => { requestAnimationFrame(() => fitToContent()); }, []);

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      {mode === '2d' ? (
        <PlanCanvas />
      ) : (
        <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-zinc-500 text-sm">Carregando 3D…</div>}>
          <Scene3D />
        </Suspense>
      )}
      <TopBar />
      {mode === '2d' && <LeftToolbar />}
      <Inspector />
      <StatusBar />
    </div>
  );
}
