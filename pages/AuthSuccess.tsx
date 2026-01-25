
import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { setCredentials } from '../store/authSlice';
import { AuthResponse } from '../types';

/**
 * AuthSuccess Component
 * This page is reached after a successful Google OAuth redirect.
 * Since the backend manages tokens via cookies, we don't look for them in the URL.
 * Instead, we immediately call /auth/me to verify the session and fetch user data.
 */
const AuthSuccess: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Prevent double execution in StrictMode
    if (hasProcessed.current) return;
    
    const handleAuth = async () => {
      console.log('🔑 AuthSuccess: Verifying session via backend cookies...');
      hasProcessed.current = true;

      try {
        // Fetch the user profile. The 'credentials: include' in api.ts 
        // will automatically send the authentication cookies set by the backend.
        // We expect the backend to either return the User OR the full AuthResponse.
        const response = await api.get<any>('/auth/me');
        
        if (!response) {
          throw new Error('User profile could not be retrieved');
        }

        // Normalize response: Backend might return just the user object,
        // or a full object containing { user, accessToken, refreshToken }.
        const user = response.user || response;
        const accessToken = response.accessToken || '';
        const refreshToken = response.refreshToken || '';

        // Update Redux state. 
        // Note: Even if tokens are managed by cookies, saving them in Redux/Storage
        // ensures compatibility with existing logic that uses Authorization headers.
        dispatch(setCredentials({
          user,
          accessToken,
          refreshToken
        }));

        toast.success(`Welcome back, ${user.name}!`);
        
        // Final redirect to dashboard
        navigate('/', { replace: true });
      } catch (error: any) {
        console.error('❌ AuthSuccess: Finalization failed', error);
        toast.error('Session initialization failed. Please log in again.');
        
        // Ensure state is clean on failure
        navigate('/login', { replace: true });
      }
    };

    handleAuth();
  }, [dispatch, navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f0f2f5]">
      <div className="flex flex-col items-center animate-in fade-in zoom-in duration-500">
        <div className="w-20 h-20 bg-[#24A1DE] rounded-[2rem] flex items-center justify-center mb-8 shadow-2xl animate-pulse">
          <span className="text-white text-4xl font-black italic">B</span>
        </div>
        <div className="bg-white px-8 py-6 rounded-3xl shadow-xl flex flex-col items-center border border-gray-100 min-w-[320px]">
          <Loader2 className="w-10 h-10 text-[#24A1DE] animate-spin mb-4" />
          <h2 className="text-xl font-black text-gray-900 tracking-tight">Securing Connection</h2>
          <p className="text-gray-400 text-sm font-medium mt-1">Establishing your Barta session...</p>
        </div>
      </div>
    </div>
  );
};

export default AuthSuccess;
