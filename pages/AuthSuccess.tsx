
import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { setCredentials } from '../store/authSlice';
import { CONFIG } from '../config';
import { AuthResponse, User } from '../types';

const AuthSuccess: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  useEffect(() => {
    const handleAuth = async () => {
      try {
        // Fetch current user profile to complete the credentials object
        // Assuming /auth/me or similar exists to get the authenticated user's data
        const response = await api.get<AuthResponse>('/user/me');
        localStorage.setItem(CONFIG.TOKEN_KEY, response.accessToken);
        localStorage.setItem(CONFIG.REFRESH_TOKEN_KEY, response.refreshToken);

        dispatch(setCredentials({
          user: response.user,
          accessToken: response.accessToken,
          refreshToken: response.refreshToken
        }));

        toast.success(`Welcome, ${response.user.firstname}!`);
        navigate('/');
      } catch (error: any) {
        toast.error('Failed to complete login. Please try again.');
        // Cleanup on failure
        localStorage.removeItem(CONFIG.TOKEN_KEY);
        localStorage.removeItem(CONFIG.REFRESH_TOKEN_KEY);
        navigate('/login');
      }
    };

    handleAuth();
  }, [location, dispatch, navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f0f2f5]">
      <div className="flex flex-col items-center animate-in fade-in zoom-in duration-500">
        <div className="w-16 h-16 bg-[#24A1DE] rounded-2xl flex items-center justify-center mb-6 shadow-xl animate-bounce">
          <span className="text-white text-3xl font-bold">B</span>
        </div>
        <Loader2 className="w-8 h-8 text-[#24A1DE] animate-spin mb-4" />
        <h2 className="text-xl font-bold text-gray-800">Finalizing connection...</h2>
        <p className="text-gray-500 mt-2">Securing your Barta session</p>
      </div>
    </div>
  );
};

export default AuthSuccess;
