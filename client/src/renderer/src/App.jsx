// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './components/AuthProvider'
import Layout from './components/Layout'
import Login from './pages/Login'
import Welcome from './pages/Welcome'
import Ask from './pages/Ask'
import Dashboard from './pages/Dashboard'

import CreateKB from './pages/CreateKB'
import ViewKB from './pages/ViewKB'
import AddContent from './pages/AddContent'
import UserProfile from './pages/UserProfile'
import Integrations from './pages/Integrations'
import Connections from './pages/Connections'

// import ConnectionsTest from './pages/ConnectionsTest'
// import Clustering from './pages/Clustering'
// import ClusteringReport from './pages/ClusteringReport'

import OnboardingClustering from './pages/OnboardingClustering'
import OnboardingDupePreview from './pages/OnboardingDupePreview'
import Updates from './pages/Updates'
import ThreadDetail from './pages/ThreadDetail'
import GmailCallback from './pages/GmailCallback'
import ReviewList from './pages/ReviewList'
import OnboardingIntegrations from './pages/OnboardingIntegrations'
import OnboardingWelcome from './pages/OnboardingWelcome'
import OnboardingFounderQA from './pages/OnboardingFounderQA'
import OnboardingUsernameSharing from './pages/OnboardingUsernameSharing'
import ProtectedRoute from './components/ProtectedRoute'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          {/* Gmail OAuth callback - can be accessed without authentication */}
          <Route path="/gmail/callback" element={<GmailCallback />} />

          {/* Welcome page - standalone without Layout */}
          <Route
            path="/welcome"
            element={
              <ProtectedRoute>
                <Welcome />
              </ProtectedRoute>
            }
          />

          <Route
            path="/onboarding-welcome"
            element={
              <ProtectedRoute>
                <OnboardingWelcome />
              </ProtectedRoute>
            }
          />

          <Route
            path="/onboarding-founder-qa"
            element={
              <ProtectedRoute>
                <OnboardingFounderQA />
              </ProtectedRoute>
            }
          />

          <Route
            path="/onboarding-integrations"
            element={
              <ProtectedRoute>
                <OnboardingIntegrations />
              </ProtectedRoute>
            }
          />

          <Route
            path="/onboarding-dupe-preview"
            element={
              <ProtectedRoute>
                <OnboardingDupePreview />
              </ProtectedRoute>
            }
          />

          <Route
            path="/onboarding-username-sharing"
            element={
              <ProtectedRoute>
                <OnboardingUsernameSharing />
              </ProtectedRoute>
            }
          />

          <Route
            path="/onboarding-clustering"
            element={
              <ProtectedRoute>
                <OnboardingClustering />
              </ProtectedRoute>
            }
          />

          {/* Protected routes with Layout */}
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <Layout>
                  <Routes>
                    <Route path="/ask" element={<Ask />} />
                    <Route path="/updates" element={<Updates />} />
                    <Route path="/thread-detail" element={<ThreadDetail />} />
                    <Route path="/review/:type" element={<ReviewList />} />
                    <Route path="/kbmanager" element={<Dashboard />} />
                    <Route path="/create-kb" element={<CreateKB />} />
                    <Route path="/kb/:id" element={<ViewKB />} />
                    <Route path="/kb/:id/add-content" element={<AddContent />} />
                    <Route path="/profile" element={<UserProfile />} />
                    <Route path="/integrations" element={<Integrations />} />
                    <Route path="/connections" element={<Connections />} />
                    {/* <Route path="/connections-test" element={<ConnectionsTest />} /> */}
                    {/* <Route path="/clustering" element={<Clustering />} />
                    <Route path="/clustering-report" element={<ClusteringReport />} /> */}
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="*" element={<Navigate to="/ask" replace />} />
                  </Routes>
                </Layout>
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
