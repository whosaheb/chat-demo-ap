
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Room, Message } from '../types';

interface ChatState {
  rooms: Room[];
  activeRoomId: string | null;
  messages: Record<string, Message[]>; // roomId -> messages
  isLoadingRooms: boolean;
  isLoadingMessages: boolean;
}

const initialState: ChatState = {
  rooms: [],
  activeRoomId: null,
  messages: {},
  isLoadingRooms: false,
  isLoadingMessages: false,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setRooms: (state, action: PayloadAction<Room[]>) => {
      state.rooms = action.payload;
    },
    setActiveRoom: (state, action: PayloadAction<string | null>) => {
      state.activeRoomId = action.payload;
    },
    setMessages: (state, action: PayloadAction<{ roomId: string; messages: Message[] }>) => {
      state.messages[action.payload.roomId] = action.payload.messages;
    },
    addMessage: (state, action: PayloadAction<Message>) => {
      const { roomId, _id } = action.payload;
      
      if (!state.messages[roomId]) {
        state.messages[roomId] = [];
      }

      // Deduplication: Don't add if message ID already exists
      const isDuplicate = state.messages[roomId].some(m => m._id === _id);
      if (isDuplicate) return;

      state.messages[roomId].push(action.payload);
      
      // Update last message in rooms list and reorder
      const roomIndex = state.rooms.findIndex(r => r._id === roomId);
      if (roomIndex !== -1) {
        state.rooms[roomIndex].lastMessage = action.payload;
        // Move active or updated room to the top
        const room = state.rooms.splice(roomIndex, 1)[0];
        state.rooms.unshift(room);
      }
    },
    setLoadingRooms: (state, action: PayloadAction<boolean>) => {
      state.isLoadingRooms = action.payload;
    },
    setLoadingMessages: (state, action: PayloadAction<boolean>) => {
      state.isLoadingMessages = action.payload;
    }
  },
});

export const { 
  setRooms, 
  setActiveRoom, 
  setMessages, 
  addMessage, 
  setLoadingRooms, 
  setLoadingMessages 
} = chatSlice.actions;
export default chatSlice.reducer;
