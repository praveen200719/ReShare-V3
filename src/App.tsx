import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { CustomerPortal } from './pages/customer/CustomerPortal';
import { OwnerPortal } from './pages/owner/OwnerPortal';
import { CommunityPortal } from './pages/community/CommunityPortal';
import { AdminPortal } from './pages/admin/AdminPortal';
import { NotFoundPage } from './pages/NotFoundPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/customer/*" element={<CustomerPortal />} />
          <Route path="/owner/*" element={<OwnerPortal />} />
          <Route path="/community/*" element={<CommunityPortal />} />
          <Route path="/admin/*" element={<AdminPortal />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
