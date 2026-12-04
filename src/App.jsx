import React from 'react'
import { HashRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AuthProvider } from './context/AuthContext'
import { AccessibilityProvider } from './context/AccessibilityContext'
import CookieConsent from './components/CookieConsent'
import ErrorBoundary from './components/ErrorBoundary'
import SessionTimeout from './components/SessionTimeout'
import ProtectedRoute from './components/ProtectedRoute'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import StudentDashboard from './pages/StudentDashboard'
import StudentOnboarding from './pages/StudentOnboarding'
import ParentDashboard from './pages/ParentDashboard'
import AssociationDashboard from './pages/AssociationDashboard'
import AdminDashboard from './pages/AdminDashboard'
import TeacherDashboard from './pages/TeacherDashboard'
import PaymentSuccess from './pages/PaymentSuccess'
import PaymentCancel from './pages/PaymentCancel'
import PrivacyPolicy from './pages/PrivacyPolicy'
import SubscriptionPlans from './components/SubscriptionPlans'
import PremiumUpgrade from './components/PremiumUpgrade'
import TermsOfService from './pages/TermsOfService'
import ResetPasswordPage from './pages/ResetPasswordPage'
import { RoleChoicePage, PendingApprovalPage } from './pages/RoleChoicePage'

function App() {
  return (
    <HashRouter>
      <AccessibilityProvider>
        <AuthProvider>
          <Toaster position="top-right" richColors />
          <SessionTimeout />
          <ErrorBoundary>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/role-choice" element={<RoleChoicePage />} />
            <Route path="/student/onboarding" element={<ProtectedRoute allowedRoles={['student']}><StudentOnboarding /></ProtectedRoute>} />
            <Route path="/pending-approval" element={<PendingApprovalPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/terms-of-service" element={<TermsOfService />} />
            <Route path="/payment/success" element={<ProtectedRoute allowedRoles={['parent']}><PaymentSuccess /></ProtectedRoute>} />
            <Route path="/payment/cancel" element={<ProtectedRoute allowedRoles={['parent']}><PaymentCancel /></ProtectedRoute>} />
            <Route path="/parent/plans" element={<ProtectedRoute allowedRoles={['parent']}><SubscriptionPlans /></ProtectedRoute>} />
            <Route path="/student/premium" element={<ProtectedRoute allowedRoles={['student']}><PremiumUpgrade /></ProtectedRoute>} />
            <Route path="/student/dashboard" element={<ProtectedRoute allowedRoles={['student']}><StudentDashboard /></ProtectedRoute>} />
            <Route path="/parent/dashboard" element={<ProtectedRoute allowedRoles={['parent']}><ParentDashboard /></ProtectedRoute>} />
            <Route path="/parent" element={<ProtectedRoute allowedRoles={['parent']}><ParentDashboard /></ProtectedRoute>} />
            <Route path="/association/dashboard" element={<ProtectedRoute allowedRoles={['association']}><AssociationDashboard /></ProtectedRoute>} />
            <Route path="/teacher/dashboard" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherDashboard /></ProtectedRoute>} />
            <Route path="/teacher" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherDashboard /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
            <Route path="*" element={<LandingPage />} />
          </Routes>
          </ErrorBoundary>
          <CookieConsent />
        </AuthProvider>
      </AccessibilityProvider>
    </HashRouter>
  )
}

export default App
