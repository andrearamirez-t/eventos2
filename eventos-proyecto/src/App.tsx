import React, { useState, useEffect } from 'react';
import { Sun, Moon, Loader2 } from 'lucide-react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { cn } from './lib/utils';
import { AuthView } from './components/AuthView';
import { UserEventView } from './components/User/UserEventView';
import { CompanyAdminPanel } from './components/Admin/CompanyAdminPanel';
import { SuperAdminPanel } from './components/Admin/SuperAdminPanel';
import { RegistrationPage } from './components/Public/RegistrationPage';
import { CheckInPage } from './components/Admin/CheckInPage';
import { User } from './types';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const hydrateSession = async () => {
      if (token && !user) {
        try {
          const res = await fetch('/api/auth/me', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            setUser(data.user);
          } else {
            const errorText = await res.text();
            console.error(`Auth session error (${res.status}):`, errorText.substring(0, 100));
            handleLogout();
          }
        } catch (error) {
          console.error("Auth error fetching /api/auth/me:", error);
          handleLogout();
        }
      }
      setLoadingAuth(false);
    };

    hydrateSession();
  }, [token, user]);

  const handleLogin = (newToken: string, userData: any) => {
    localStorage.setItem('token', newToken);
    setUser(userData);
    setToken(newToken);
    setLoadingAuth(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  if (loadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className={cn(
        "min-h-screen font-sans selection:bg-indigo-100 transition-colors",
        isDarkMode ? "dark bg-slate-950 text-slate-50" : "bg-slate-50 text-slate-900"
      )}>
        <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3">
          <button onClick={toggleTheme} className="p-4 rounded-full bg-white dark:bg-slate-800 shadow-2xl border border-slate-100 dark:border-slate-700 hover:scale-110 active:scale-95 transition-all text-slate-600 dark:text-slate-300">
            {isDarkMode ? <Sun className="w-6 h-6 text-yellow-500" /> : <Moon className="w-6 h-6 text-indigo-600" />}
          </button>
        </div>

        <Routes>
          <Route path="/register/:eventId" element={<RegistrationPage />} />
          <Route path="/events/:eventId/checkin" element={<CheckInPage />} />
          <Route path="/" element={
            !token ? (
              <AuthView onLogin={handleLogin} />
            ) : (
              <>
                {user?.role === 'super_admin' && <SuperAdminPanel token={token} onLogout={handleLogout} />}
                {user?.role === 'admin' && <CompanyAdminPanel token={token} onLogout={handleLogout} />}
                {user?.role === 'user' && <UserEventView token={token} user={user} onLogout={handleLogout} />}
              </>
            )
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

