import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/lib/auth';
import { ToastProvider } from '@/components/Toast';
import { Spinner } from '@/components/Modal';

import Landing from '@/pages/Landing';
import HowItWorks from '@/pages/HowItWorks';
import OurStory from '@/pages/OurStory';
import SignIn from '@/pages/auth/SignIn';
import SignUp from '@/pages/auth/SignUp';
import ResetPassword from '@/pages/auth/ResetPassword';
import UpdatePassword from '@/pages/auth/UpdatePassword';
import Dashboard from '@/pages/Dashboard';
import CreateCapsule from '@/pages/CreateCapsule';
import JoinCapsule from '@/pages/JoinCapsule';
import CapsuleDetail from '@/pages/CapsuleDetail';
import LetterEditor from '@/pages/LetterEditor';
import LetterOpening from '@/pages/LetterOpening';
import MemoryWall from '@/pages/MemoryWall';
import Reflection from '@/pages/Reflection';
import Admin from '@/pages/Admin';

function Protected({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen bg-ink flex items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (!session) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/signin?next=${next}`} replace />;
  }
  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/our-story" element={<OurStory />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/update-password" element={<UpdatePassword />} />
            <Route path="/join/:code" element={<JoinCapsule />} />
            <Route path="/join" element={<JoinCapsule />} />
            <Route
              path="/dashboard"
              element={
                <Protected>
                  <Dashboard />
                </Protected>
              }
            />
            <Route
              path="/create"
              element={
                <Protected>
                  <CreateCapsule />
                </Protected>
              }
            />
            <Route
              path="/capsule/:id"
              element={
                <Protected>
                  <CapsuleDetail />
                </Protected>
              }
            />
            <Route
              path="/capsule/:id/write"
              element={
                <Protected>
                  <LetterEditor />
                </Protected>
              }
            />
            <Route
              path="/capsule/:id/open"
              element={
                <Protected>
                  <LetterOpening />
                </Protected>
              }
            />
            <Route
              path="/capsule/:id/memory-wall"
              element={
                <Protected>
                  <MemoryWall />
                </Protected>
              }
            />
            <Route
              path="/capsule/:id/reflect"
              element={
                <Protected>
                  <Reflection />
                </Protected>
              }
            />
            <Route
              path="/admin"
              element={
                <Protected>
                  <Admin />
                </Protected>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
