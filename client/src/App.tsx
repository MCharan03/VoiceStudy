import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ButtonLink } from './components/ui/Button';
import { AssessmentPage } from './pages/Assessment';
import { HomePage } from './pages/Home';
import { ResultsPage } from './pages/Results';
import { SetupPage } from './pages/Setup';

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl py-20 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-600">404</p>
      <h1 className="mt-3 text-3xl font-semibold">That page is not part of this study plan</h1>
      <p className="mt-2 text-ink-soft">
        Head back home or start a fresh assessment — both are one click away.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <ButtonLink to="/">Back home</ButtonLink>
        <ButtonLink to="/setup" variant="secondary">
          Start a session
        </ButtonLink>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/setup" element={<SetupPage />} />
        <Route path="/assess" element={<AssessmentPage />} />
        <Route path="/results/:sessionId" element={<ResultsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppShell>
  );
}
