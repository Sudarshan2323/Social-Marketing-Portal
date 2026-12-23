import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiRequest, setClientAuthTokens } from '@/lib/api';
import type { User } from '@/types';

interface AuthState {
  user: User | null;
  status: 'idle' | 'loading' | 'authenticated' | 'unauthenticated';
  initialized: boolean;
  error: string | null;
  otpChallenge: {
    challengeId: string;
    phoneMasked: string;
    devPreviewOtp?: string;
    providerMode: 'mock';
  } | null;
}

const initialState: AuthState = {
  user: null,
  status: 'idle',
  initialized: false,
  error: null,
  otpChallenge: null,
};

export const hydrateSession = createAsyncThunk(
  'auth/hydrateSession',
  async () => {
    try {
      const refreshRes = await apiRequest<{
        accessToken: string;
        csrfToken: string;
        user: User;
      }>('/api/auth/refresh', {
        method: 'POST',
        skipAuthRetry: true,
      });
      setClientAuthTokens(refreshRes.data.accessToken, refreshRes.data.csrfToken);
      return refreshRes.data.user;
    } catch {
      setClientAuthTokens(null, null);
      return null;
    }
  },
  {
    condition: (_arg, { getState }) => {
      const auth = (getState() as { auth: AuthState }).auth;
      return auth.status === 'idle' && !auth.initialized;
    },
  },
);

export const loginUser = createAsyncThunk(
  'auth/login',
  async (payload: {
    identifier: string;
    password: string;
    visitorSessionId?: string;
    shareCode?: string;
  }) => {
    const res = await apiRequest<{
      accessToken: string;
      csrfToken: string;
      user: User;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRetry: true,
    });
    setClientAuthTokens(res.data.accessToken, res.data.csrfToken);
    return res.data.user;
  },
);

export const registerUser = createAsyncThunk(
  'auth/register',
  async (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'public' | 'business';
    consentMarketing?: boolean;
    preferredLocation?: {
      stateId?: string | null;
      districtId?: string | null;
      cityId?: string | null;
    };
    visitorSessionId?: string;
    shareCode?: string;
  }) => {
    const res = await apiRequest<{
      accessToken: string;
      csrfToken: string;
      user: User;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRetry: true,
    });
    setClientAuthTokens(res.data.accessToken, res.data.csrfToken);
    return res.data.user;
  },
);

export const logoutUser = createAsyncThunk('auth/logout', async () => {
  await apiRequest('/api/auth/logout', { method: 'POST', skipAuthRetry: true }).catch(() => null);
  setClientAuthTokens(null, null);
});

export const updateProfile = createAsyncThunk(
  'auth/updateProfile',
  async (payload: {
    name?: string;
    phone?: string;
    bio?: string;
    consentMarketing?: boolean;
    preferredLocation?: {
      stateId?: string | null;
      districtId?: string | null;
      cityId?: string | null;
    };
  }) => {
    const res = await apiRequest<User>('/api/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },
);

export const requestPhoneOtp = createAsyncThunk(
  'auth/requestPhoneOtp',
  async (phone?: string) => {
    const res = await apiRequest<{
      challengeId: string;
      phoneMasked: string;
      devPreviewOtp?: string;
      providerMode: 'mock';
    }>('/api/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify(phone ? { phone } : {}),
    });
    return res.data;
  },
);

export const verifyPhoneOtp = createAsyncThunk(
  'auth/verifyPhoneOtp',
  async (payload: { challengeId: string; code: string }) => {
    const res = await apiRequest<User>('/api/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },
);

export const refreshCurrentUser = createAsyncThunk('auth/refreshCurrentUser', async () => {
  const res = await apiRequest<User>('/api/auth/me');
  return res.data;
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearAuthError(state) {
      state.error = null;
    },
    setUserTokenBalance(state, action: { payload: number }) {
      if (state.user) {
        state.user.tokenBalance = action.payload;
      }
    },
    setAuthenticatedUser(state, action: { payload: User }) {
      state.user = action.payload;
      state.status = 'authenticated';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrateSession.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(hydrateSession.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = action.payload ? 'authenticated' : 'unauthenticated';
        state.initialized = true;
      })
      .addCase(hydrateSession.rejected, (state) => {
        state.user = null;
        state.status = 'unauthenticated';
        state.initialized = true;
      })
      .addCase(loginUser.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'authenticated';
        state.initialized = true;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.status = 'unauthenticated';
        state.error = action.error.message ?? 'Login failed';
      })
      .addCase(registerUser.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'authenticated';
        state.initialized = true;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.status = 'unauthenticated';
        state.error = action.error.message ?? 'Registration failed';
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.status = 'unauthenticated';
        state.otpChallenge = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.user = action.payload;
      })
      .addCase(requestPhoneOtp.fulfilled, (state, action) => {
        state.otpChallenge = action.payload;
      })
      .addCase(verifyPhoneOtp.fulfilled, (state, action) => {
        state.user = action.payload;
        state.otpChallenge = null;
      })
      .addCase(refreshCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'authenticated';
      });
  },
});

export const { clearAuthError, setUserTokenBalance, setAuthenticatedUser } = authSlice.actions;
export default authSlice.reducer;
