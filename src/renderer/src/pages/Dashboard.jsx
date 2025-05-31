import { supabase } from '../supabaseClient';
import { useAuth } from '../components/AuthProvider';

export default function Dashboard() {
  const { user } = useAuth();

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-50">
      <h1 className="mb-4 text-2xl font-semibold">
        Welcome, {user?.email || 'Friend'}!
      </h1>
      <button
        onClick={handleLogout}
        className="rounded bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500"
      >
        Sign out
      </button>
    </main>
  );
}
