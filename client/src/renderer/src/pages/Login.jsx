import CustomAuth from '../components/CustomAuth';
import { useAuth } from '../hooks/useAuth';
import { Navigate } from 'react-router-dom';

export default function Login() {
  const { session } = useAuth();

  if (session) {
    return <Navigate to="/search" replace />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50 flex items-center justify-center p-6">
      <CustomAuth />
    </div>
  );
}