import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiRequest } from '@/lib/api';
import type { NotificationItem } from '@/types';

interface NotificationsState {
  items: NotificationItem[];
  unreadCount: number;
  loading: boolean;
}

const initialState: NotificationsState = {
  items: [],
  unreadCount: 0,
  loading: false,
};

export const fetchNotifications = createAsyncThunk('notifications/fetch', async () => {
  const res = await apiRequest<{ items: NotificationItem[]; unreadCount: number }>('/api/notifications');
  return res.data;
});

export const markNotificationReadThunk = createAsyncThunk(
  'notifications/markRead',
  async (id: string) => {
    const res = await apiRequest<NotificationItem>(`/api/notifications/${id}/read`, {
      method: 'POST',
    });
    return res.data;
  },
);

export const markAllNotificationsReadThunk = createAsyncThunk(
  'notifications/markAllRead',
  async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
  },
);

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.items = action.payload.items;
        state.unreadCount = action.payload.unreadCount;
        state.loading = false;
      })
      .addCase(fetchNotifications.rejected, (state) => {
        state.loading = false;
      })
      .addCase(markNotificationReadThunk.fulfilled, (state, action) => {
        state.items = state.items.map((item) =>
          item.id === action.payload.id ? { ...item, isRead: true } : item,
        );
        state.unreadCount = state.items.filter((i) => !i.isRead).length;
      })
      .addCase(markAllNotificationsReadThunk.fulfilled, (state) => {
        state.items = state.items.map((item) => ({ ...item, isRead: true }));
        state.unreadCount = 0;
      });
  },
});

export default notificationsSlice.reducer;
