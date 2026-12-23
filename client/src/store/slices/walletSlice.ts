import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiRequest } from '@/lib/api';
import type { PayoutMethod, RewardTransaction, UserWallet, WithdrawalRecord } from '@/types';

interface WalletState {
  wallet: UserWallet | null;
  minWithdrawalPaise: number;
  transactions: RewardTransaction[];
  withdrawals: WithdrawalRecord[];
  loading: boolean;
}

const initialState: WalletState = {
  wallet: null,
  minWithdrawalPaise: 10000,
  transactions: [],
  withdrawals: [],
  loading: false,
};

export const fetchWalletOverview = createAsyncThunk('wallet/fetchOverview', async () => {
  const res = await apiRequest<{
    wallet: UserWallet;
    minWithdrawalPaise: number;
    transactions: RewardTransaction[];
    withdrawals: WithdrawalRecord[];
  }>('/api/wallet/me');
  return res.data;
});

export const addPayoutMethod = createAsyncThunk(
  'wallet/addPayoutMethod',
  async (
    payload:
      | { type: 'upi'; accountHolderName: string; upiHandle: string }
      | { type: 'bank'; accountHolderName: string; accountNumber: string; ifscCode: string },
  ) => {
    const res = await apiRequest<PayoutMethod[]>('/api/wallet/payout-methods', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },
);

export const submitWithdrawal = createAsyncThunk(
  'wallet/submitWithdrawal',
  async (payload: { amountPaise: number; payoutMethodId: string }) => {
    const res = await apiRequest<WithdrawalRecord>('/api/withdrawals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },
);

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchWalletOverview.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchWalletOverview.fulfilled, (state, action) => {
        state.wallet = action.payload.wallet;
        state.minWithdrawalPaise = action.payload.minWithdrawalPaise;
        state.transactions = action.payload.transactions;
        state.withdrawals = action.payload.withdrawals;
        state.loading = false;
      })
      .addCase(fetchWalletOverview.rejected, (state) => {
        state.loading = false;
      })
      .addCase(addPayoutMethod.fulfilled, (state, action) => {
        if (state.wallet) {
          state.wallet.payoutMethods = action.payload;
        }
      });
  },
});

export default walletSlice.reducer;
