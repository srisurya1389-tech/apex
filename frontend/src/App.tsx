import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { IntroVideoOverlay } from './components/IntroVideoOverlay';
import { ToastProvider } from './components/Toast';
import { MainLayout } from './layouts/MainLayout';
import { CommandCenter } from './pages/CommandCenter';
import { TyreDegradationLab } from './pages/TyreDegradationLab';
import { TelemetryLab } from './pages/TelemetryLab';
import { CircuitIntelligence } from './pages/CircuitIntelligence';
import { StrategySimulator } from './pages/StrategySimulator';
import { PerformanceIntelligence } from './pages/PerformanceIntelligence';
import { MathematicsEngine } from './pages/MathematicsEngine';
import { ReportsExports } from './pages/ReportsExports';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <IntroVideoOverlay>
          <BrowserRouter>
            <Routes>
              <Route element={<MainLayout />}>
                <Route index element={<Navigate to="/command" replace />} />
                <Route path="command" element={<CommandCenter />} />
                <Route path="degradation" element={<TyreDegradationLab />} />
                <Route path="telemetry" element={<TelemetryLab />} />
                <Route path="circuits" element={<CircuitIntelligence />} />
                <Route path="strategy" element={<StrategySimulator />} />
                <Route path="performance" element={<PerformanceIntelligence />} />
                <Route path="math" element={<MathematicsEngine />} />
                <Route path="reports" element={<ReportsExports />} />
                <Route path="*" element={<Navigate to="/command" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </IntroVideoOverlay>
      </ToastProvider>
    </MotionConfig>
  );
}
