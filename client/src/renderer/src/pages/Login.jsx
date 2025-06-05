import CustomAuth from '../components/CustomAuth';
import { useAuth } from '../hooks/useAuth';
import { Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';

export default function Login() {
  const { session } = useAuth();
  const [isNewSignup, setIsNewSignup] = useState(false);

  // TODO: SEE WHAT THIS LOGIN LOGIC IS AND IF WE STILL NEED IT!
  useEffect(() => {
    // Check if this is a new signup from the localStorage flag
    const hasSignupFlag = localStorage.getItem('dupe_new_signup') === 'true';
    setIsNewSignup(hasSignupFlag);
    
    // Clear the flag once we've checked it
    if (hasSignupFlag) {
      localStorage.removeItem('dupe_new_signup');
    }
  }, [session]);

  if (session) {
    // Route new signups to welcome page, existing users to search
    if (isNewSignup) {
      return <Navigate to="/welcome" replace />;
    } else {
      return <Navigate to="/welcome" replace />;
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60 flex items-center justify-center p-6">
      <CustomAuth />
    </div>
  );
}