import { useEffect, useState } from 'react';
import { Auth as SupaAuth } from '@supabase/auth-ui-react';
import { ThemeSupa } from '@supabase/auth-ui-shared';
import { supabase } from '../supabaseClient';

export default function AuthGate() {
  const [session, setSession] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => setSession(session));

    return () => subscription.unsubscribe();
  }, []);

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <SupaAuth
          supabaseClient={supabase}
          appearance={{
            theme: ThemeSupa //,
            // variables: {
            //   default: {
            //     colors: {
            //       brand: '#4f46e5',
            //       brandAccent: '#4338ca',
            //     },
            //   },
            // },
          }}
          providers={[]}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center text-xl">
      Logged in!
    </div>
  );
}
