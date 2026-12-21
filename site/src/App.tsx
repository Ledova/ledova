import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { About } from './pages/About';
import { Contact } from './pages/Contact';
import { PrivacyPolicy } from './pages/PrivacyPolicy';
import { TermsOfService } from './pages/TermsOfService';
import { TermsOfService20261210 } from './pages/TermsOfService20261210';
import { TermsOfService as TermsOfService20261122 } from './pages/TermsOfService20261122';
import { DeletionTerms } from './pages/DeletionTerms';
import { InfrastructureTerms } from './pages/InfrastructureTerms';
import { RegistryTerms } from './pages/RegistryTerms';
import { ExperimentalTerms } from './pages/ExperimentalTerms';
import { NotFound } from './pages/NotFound';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="features" element={<Navigate to="/" replace />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="privacy-policy" element={<PrivacyPolicy />} />
          <Route path="terms-of-service" element={<TermsOfService />} />
          <Route path="terms-of-service/2026-12-22" element={<TermsOfService />} />
          <Route path="terms-of-service/2026-12-10" element={<TermsOfService20261210 />} />
          <Route path="terms-of-service/2026-11-22" element={<TermsOfService20261122 />} />
          <Route path="terms-of-service/2026-11-21" element={<DeletionTerms />} />
          <Route path="terms-of-service/2026-11-15" element={<InfrastructureTerms />} />
          <Route path="terms-of-service/2026-11-09" element={<RegistryTerms />} />
          <Route path="terms-of-service/2026-10-14" element={<ExperimentalTerms />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
