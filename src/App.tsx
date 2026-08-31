
import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import ErrorBoundary from '@/src/ErrorBoundary';
import Navbar from '@/src/components/Navbar';
import Footer from '@/src/components/Footer';
import { AuthProvider } from '@/src/lib/auth';
import ProtectedRoute from '@/src/components/ProtectedRoute';
import AdminRoute from '@/src/components/AdminRoute';

const Landing = lazy(() => import('@/src/pages/Landing'));
const Login = lazy(() => import('@/src/pages/Login'));
const Signup = lazy(() => import('@/src/pages/Signup'));
const ForgotPassword = lazy(() => import('@/src/pages/ForgotPassword'));
const Dashboard = lazy(() => import('@/src/pages/Dashboard'));
const Profile = lazy(() => import('@/src/pages/Profile'));
const InterviewSetup = lazy(() => import('@/src/pages/InterviewSetup'));
const InterviewLive = lazy(() => import('@/src/pages/InterviewLive'));
const InterviewHistory = lazy(() => import('@/src/pages/InterviewHistory'));
const Results = lazy(() => import('@/src/pages/Results'));
const VerifyEmail = lazy(() => import('@/src/pages/VerifyEmail'));
const Privacy = lazy(() => import('@/src/pages/Privacy'));
const Terms = lazy(() => import('@/src/pages/Terms'));
const AdminLayout = lazy(() => import('@/src/pages/admin/AdminLayout'));
const AdminOverview = lazy(() => import('@/src/pages/admin/AdminOverview'));
const AdminUsers = lazy(() => import('@/src/pages/admin/AdminUsers'));
const AdminUserDetail = lazy(() => import('@/src/pages/admin/AdminUserDetail'));
const AdminInterviews = lazy(() => import('@/src/pages/admin/AdminInterviews'));
const AdminInterviewDetail = lazy(() => import('@/src/pages/admin/AdminInterviewDetail'));

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading page">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const isLanding = location.pathname === '/';
  
  // Scroll to top on route change (skip when navigating to a landing section anchor)
  useEffect(() => {
    const scrollTo = (location.state as { scrollTo?: string } | null)?.scrollTo;
    if (scrollTo) return;
    window.scrollTo(0, 0);
  }, [location.pathname, location.state]);
  
  // Hide navbar and footer on interview live pages
  const isInterviewLive = location.pathname.startsWith('/interview/live');
  const hideNavbar = isInterviewLive;
  const hideFooter = isInterviewLive;

  return (
    <ErrorBoundary>
      <AuthProvider>
        <div
          className={
            isInterviewLive
              ? 'min-h-[100dvh] overflow-hidden bg-[#0c1117] font-sans text-white'
              : 'min-h-[100dvh] overflow-x-hidden bg-[#0c1117] font-sans text-white'
          }
        >
          {!hideNavbar && <Navbar />}
          <main
            className={
              isInterviewLive
                ? 'm-0 h-[100dvh] w-full overflow-hidden p-0'
                : isLanding
                  ? 'm-0 w-full p-0'
                  : 'container mx-auto px-3 py-5 sm:px-4 sm:py-8'
            }
          >
            <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />

              <Route
                path="/verify-email"
                element={
                  <ProtectedRoute allowUnverified>
                    <VerifyEmail />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/history"
                element={
                  <ProtectedRoute>
                    <InterviewHistory />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/interview/setup"
                element={
                  <ProtectedRoute>
                    <InterviewSetup />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/interview/live/:id"
                element={
                  <ProtectedRoute>
                    <InterviewLive />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/results/:id"
                element={
                  <ProtectedRoute>
                    <Results />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminLayout />
                  </AdminRoute>
                }
              >
                <Route index element={<AdminOverview />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="users/:uid" element={<AdminUserDetail />} />
                <Route path="interviews" element={<AdminInterviews />} />
                <Route path="interviews/:id" element={<AdminInterviewDetail />} />
              </Route>

              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
            </Suspense>
          </main>
          {!hideFooter && <Footer />}
        </div>
      </AuthProvider>
    </ErrorBoundary>
  );
}
