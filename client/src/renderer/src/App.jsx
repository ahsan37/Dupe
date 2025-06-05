// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider } from './components/AuthProvider';
import QueryProvider from './components/QueryProvider';
import { initializeCache } from './lib/cacheUtils';
import Layout from './components/Layout';
import Login from './pages/Login';
import Welcome from './pages/Welcome';
import Ask from './pages/Ask';
import KBManager from './pages/KBManager';
import CreateKB from './pages/CreateKB';
import ViewKB from './pages/ViewKB';
import AddContent from './pages/AddContent';
import UserProfile from './pages/UserProfile';
import Integrations from './pages/Integrations';
import Connections from './pages/Connections';
import ConnectionsTest from './pages/ConnectionsTest';
import ProtectedRoute from './components/ProtectedRoute';

export default function App() {
  // Initialize cache on app startup
  useEffect(() => {
    initializeCache()
  }, [])

  return (
    <QueryProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            
            {/* Welcome page - standalone without Layout */}
            <Route 
              path="/welcome" 
              element={
                <ProtectedRoute>
                  <Welcome />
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
                      <Route path="/kbmanager" element={<KBManager />} />
                      <Route path="/create-kb" element={<CreateKB />} />
                      <Route path="/kb/:id" element={<ViewKB />} />
                      <Route path="/kb/:id/add-content" element={<AddContent />} />
                      <Route path="/profile" element={<UserProfile />} />
                      <Route path="/integrations" element={<Integrations />} />
                      <Route path="/connections" element={<Connections />} />
                      <Route path="/connections-test" element={<ConnectionsTest />} />
                      <Route path="*" element={<Navigate to="/ask" replace />} />
                    </Routes>
                  </Layout>
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryProvider>
  );
}
