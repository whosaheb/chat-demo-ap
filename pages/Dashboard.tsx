
import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { 
  Search, Menu, Send, Paperclip, MoreVertical, LogOut, Settings,
  X, Plus, RefreshCw, MessageSquare, Smile, ChevronLeft, User as UserIcon,
  Download, FileText, Music, Loader2, PlayCircle, Image as ImageIcon, Users, UserPlus
} from 'lucide-react';
import { RootState } from '../store/store';
import { api } from '../services/api';
import { socketService } from '../services/socket';
import { setRooms, setActiveRoom, setMessages, addMessage, setLoadingRooms, setLoadingMessages } from '../store/chatSlice';
import { Room, Message, User, PaginatedResponse, MessageType } from '../types';

// --- Sub-components ---

const MessageItem = React.memo(({ msg, isOwn, isHighlighted }: { msg: Message, isOwn: boolean, isHighlighted: boolean }) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [authenticatedUrl, setAuthenticatedUrl] = useState<string | null>(null);
  const [isLoadingAuthMedia, setIsLoadingAuthMedia] = useState(false);

  const getFetchUrl = useCallback((baseUrl: string) => {
    const senderId = typeof msg.sender === 'string' ? msg.sender : msg.sender?._id;
    if (!senderId) return baseUrl;
    const separator = baseUrl.includes('?') ? '&' : '?';
    return `${baseUrl}${separator}userId=${senderId}`;
  }, [msg.sender]);

  useEffect(() => {
    let currentBlobUrl: string | null = null;
    let isMounted = true;
    const isMedia = [MessageType.IMAGE, MessageType.VIDEO, MessageType.AUDIO].includes(msg.type);
    
    if (isMedia) {
      setIsLoadingAuthMedia(true);
      const fetchMedia = async () => {
        try {
          const fetchUrl = getFetchUrl(msg.content);
          const blob = await api.getFileBlob(fetchUrl);
          if (isMounted) {
            currentBlobUrl = URL.createObjectURL(blob);
            setAuthenticatedUrl(currentBlobUrl);
          }
        } catch (err) {
          console.error("Media fetch failed:", err);
        } finally {
          if (isMounted) setIsLoadingAuthMedia(false);
        }
      };
      fetchMedia();
    }
    return () => {
      isMounted = false;
      if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
    };
  }, [msg.content, msg.type, getFetchUrl]);

  const handleDownloadOrPreview = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    const previewToast = toast.loading('Accessing file...');
    try {
      const fetchUrl = getFetchUrl(msg.content);
      const blob = await api.getFileBlob(fetchUrl);
      const url = URL.createObjectURL(blob);
      const isPdf = msg.content.toLowerCase().endsWith('.pdf');
      if (msg.type === MessageType.IMAGE || msg.type === MessageType.VIDEO || isPdf) {
        window.open(url, '_blank');
      } else {
        const fileName = msg.content.split('/').pop() || 'attachment';
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      toast.success('Done', { id: previewToast });
      setTimeout(() => URL.revokeObjectURL(url), 15000);
    } catch (err: any) {
      toast.error('Download failed', { id: previewToast });
    } finally {
      setIsProcessing(false);
    }
  };

  const renderContent = () => {
    if (isLoadingAuthMedia) {
      return (
        <div className="flex items-center justify-center p-8 bg-gray-100/50 rounded-xl min-w-[200px]">
           <Loader2 className="animate-spin text-[#24A1DE]" size={20} />
        </div>
      );
    }
    const mediaSrc = authenticatedUrl || msg.content;
    switch (msg.type) {
      case MessageType.IMAGE:
        return (
          <div className="mt-1 rounded-xl overflow-hidden border border-gray-100 shadow-md bg-white">
            <img src={mediaSrc} alt="Image" className="max-h-[450px] w-full object-contain cursor-pointer" onClick={handleDownloadOrPreview} loading="lazy" />
          </div>
        );
      case MessageType.VIDEO:
        return (
          <div className="mt-1 rounded-xl overflow-hidden bg-black aspect-video relative group">
            <video src={mediaSrc} controls className="w-full h-full object-contain" />
          </div>
        );
      case MessageType.AUDIO:
        return (
          <div className="mt-1 flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-100 min-w-[260px]">
            <Music size={20} className="text-[#24A1DE]" />
            <audio src={mediaSrc} controls className="h-8 flex-1" />
          </div>
        );
      case MessageType.FILE:
        const fileName = msg.content.split('/').pop() || 'Document';
        return (
          <button onClick={handleDownloadOrPreview} className="mt-1 flex items-center gap-3 p-3 rounded-xl border bg-gray-50 hover:bg-white transition-all w-full max-w-[280px]">
            <FileText size={24} className="text-[#24A1DE]" />
            <span className="text-sm font-bold truncate flex-1 text-left">{fileName}</span>
            <Download size={18} className="text-gray-400" />
          </button>
        );
      default:
        return <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">{msg.content}</p>;
    }
  };

  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-1 duration-200`}>
      <div className={`max-w-[85%] md:max-w-[70%] px-4 py-2.5 rounded-2xl shadow-sm ${
        isOwn ? 'bg-[#dcf8c6] text-gray-800 rounded-tr-none' : 'bg-white text-gray-800 rounded-tl-none border border-gray-200'
      } ${isHighlighted ? 'ring-2 ring-[#24A1DE]' : ''}`}>
        {renderContent()}
        <div className={`text-[9px] mt-1 flex justify-end gap-1 font-bold opacity-40 ${isOwn ? 'text-gray-700' : 'text-gray-500'}`}>
           {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
           {isOwn && <span className="text-[#24A1DE]">✓✓</span>}
        </div>
      </div>
    </div>
  );
});

const RoomItem = React.memo(({ room, isActive, isTyping, onClick }: { room: Room, isActive: boolean, isTyping: boolean, onClick: () => void }) => {
  return (
    <div onClick={onClick} className={`flex items-center gap-3 px-4 py-3 mx-2 my-1 rounded-2xl cursor-pointer transition-all ${
      isActive ? 'bg-[#24A1DE] text-white shadow-md' : 'hover:bg-gray-100'
    }`}>
      <div className={`w-12 h-12 rounded-full shrink-0 flex items-center justify-center font-bold text-lg border-2 ${
        isActive ? 'bg-white/20 border-white/20' : 'bg-white border-gray-100 text-gray-400'
      }`}>
        {room.name?.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-baseline">
          <h3 className="font-bold truncate text-[15px]">{room.name}</h3>
          {room.lastMessage && (
            <span className={`text-[10px] ml-2 font-medium opacity-60`}>
              {new Date(room.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </div>
        <div className="text-[13px] truncate flex items-center gap-1.5 opacity-70">
          {isTyping ? <span className="italic animate-pulse font-bold">typing...</span> : (
            <span className="truncate">
              {room.lastMessage?.type === MessageType.TEXT ? room.lastMessage.content : room.lastMessage ? `[${room.lastMessage.type}]` : 'No messages yet'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

const UserSearchResultItem = React.memo(({ user, onClick }: { user: User, onClick: () => void }) => {
  return (
    <div onClick={onClick} className="flex items-center gap-3 px-4 py-3 mx-2 my-1 rounded-2xl cursor-pointer transition-all hover:bg-[#24A1DE]/5 active:bg-[#24A1DE]/10 border border-transparent hover:border-[#24A1DE]/10">
      <div className="w-11 h-11 rounded-full bg-gray-100 border-2 border-white flex items-center justify-center text-[#24A1DE] font-black shrink-0 shadow-sm">
        {user.firstname?.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="font-bold truncate text-[14px] text-gray-900">{user.firstname}</h3>
        <p className="text-[12px] text-gray-500 font-medium">@{user.lastname}</p>
      </div>
      <div className="w-8 h-8 rounded-full bg-[#24A1DE]/10 flex items-center justify-center text-[#24A1DE]">
        <UserPlus size={16} />
      </div>
    </div>
  );
});

const EmojiPicker = ({ onSelect, onClose }: { onSelect: (emoji: string) => void, onClose: () => void }) => {
  const emojis = ['😀','😃','😄','😁','😆','😅','😂','🤣','😊','😇','🙂','🙃','😉','😌','😍','🥰','😘','😗','😙','😚','😋','😛','😝','😜','🤪','🤨','🧐','🤓','😎','🤩','🥳','😏','😒','😞','😔','😟','😕','🙁','☹️','😣','😖','😫','😩','🥺','😢','😭','😤','😠','😡','🤬','🤯','😳','🥵','🥶','😱','😨','😰','😥','😓','🤗','🤔','🤭','🤫','🤥','😶','😐','😑','😬','🙄','😯','😦','😧','😮','😲','🥱','😴','🤤','😪','😵','🤐','🥴','🤢','🤮','🤧','😷','🤒','🤕','🤑','🤠','😈','👿','👹','👺','🤡','💩','👻','💀','☠️','👽','👾','🤖','🎃','😺','😸','😻','😼','😽','🙀','😿','😾','❤️','👍','👎','👋','👏','🔥','✨'];
  return (
    <div className="absolute bottom-20 left-4 bg-white border border-gray-200 rounded-2xl shadow-2xl w-72 max-h-80 z-[100] flex flex-col overflow-hidden animate-in zoom-in-95">
      <div className="p-3 border-b border-gray-100 flex justify-between items-center bg-gray-50">
        <span className="text-xs font-black text-gray-400 uppercase tracking-widest">Emojis</span>
        <button onClick={onClose} className="p-1 hover:bg-gray-200 rounded-full transition-colors"><X size={14}/></button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 grid grid-cols-7 gap-1">
        {emojis.map((emoji, i) => (
          <button key={i} onClick={() => onSelect(emoji)} className="text-2xl hover:bg-blue-50 p-2 rounded-xl transition-transform active:scale-125">{emoji}</button>
        ))}
      </div>
    </div>
  );
};

// --- Main Dashboard ---

const Dashboard: React.FC = () => {
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const accessToken = useSelector((state: RootState) => state.auth.accessToken);
  const rooms = useSelector((state: RootState) => state.chat.rooms);
  const activeRoomId = useSelector((state: RootState) => state.chat.activeRoomId);
  const roomMessages = useSelector((state: RootState) => activeRoomId ? state.chat.messages[activeRoomId] || [] : []);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<User[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);

  const [messageInput, setMessageInput] = useState('');
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isChatSearching, setIsChatSearching] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  // typingUsers structure: { [roomId]: string[] }
  const [typingUsers, setTypingUsers] = useState<Record<string, string[]>>({});
  const typingTimeoutRef = useRef<Record<string, any>>({});
  const lastTypingEmit = useRef<number>(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => { messagesEndRef.current?.scrollIntoView({ behavior }); }, []);

  const fetchRooms = useCallback(async () => {
    dispatch(setLoadingRooms(true));
    try {
      const response = await api.get<Room[] | PaginatedResponse<Room>>('/room/list');
      dispatch(setRooms(Array.isArray(response) ? response : response.data || []));
    } catch (error) {} finally { dispatch(setLoadingRooms(false)); }
  }, [dispatch]);

  const fetchMessages = useCallback(async (roomId: string) => {
    dispatch(setLoadingMessages(true));
    try {
      const response = await api.get<Message[] | PaginatedResponse<Message>>(`/messages/room/${roomId}`);
      dispatch(setMessages({ roomId, messages: Array.isArray(response) ? response : response.data || [] }));
    } catch (error) {} finally { dispatch(setLoadingMessages(false)); }
  }, [dispatch]);

  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setUserSearchResults([]);
      setIsSearchingUsers(false);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setIsSearchingUsers(true);
      try {
        const response = await api.get<PaginatedResponse<User>>(`/user/list?search=${encodeURIComponent(searchQuery)}`);
        const results = response.data || [];
        setUserSearchResults(results.filter(u => u._id !== user?._id));
      } catch (err) {
        console.error('User search failed', err);
      } finally {
        setIsSearchingUsers(false);
      }
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, user?._id]);

  useEffect(() => {
    fetchRooms();
    
    // Connect socket and handle auth
    if (accessToken) {
      socketService.connect(accessToken);
    }

    const handleNewMessage = (message: Message) => dispatch(addMessage(message));
    
    // Enhanced typing handler to be more defensive with property names
    const handleTyping = (data: any) => {
      const remoteUserId = data.userId || data.id || data.senderId;
      const remoteRoomId = data.roomId || data.room;
      
      if (!remoteUserId || !remoteRoomId || remoteUserId === user?._id) return;

      setTypingUsers(prev => {
        const currentInRoom = prev[remoteRoomId] || [];
        if (currentInRoom.includes(remoteUserId)) return prev;
        return { ...prev, [remoteRoomId]: [...currentInRoom, remoteUserId] };
      });

      const timeoutKey = `${remoteRoomId}_${remoteUserId}`;
      if (typingTimeoutRef.current[timeoutKey]) {
        clearTimeout(typingTimeoutRef.current[timeoutKey]);
      }

      // Hide indicator after a period of silence
      typingTimeoutRef.current[timeoutKey] = setTimeout(() => {
        setTypingUsers(prev => {
          const updated = (prev[remoteRoomId] || []).filter(id => id !== remoteUserId);
          return { ...prev, [remoteRoomId]: updated };
        });
        delete typingTimeoutRef.current[timeoutKey];
      }, 4000);
    };

    socketService.on('newMessage', handleNewMessage);
    socketService.on('participantTyping', handleTyping);
    
    return () => { 
      socketService.off('newMessage'); 
      socketService.off('participantTyping');
      Object.values(typingTimeoutRef.current).forEach(clearTimeout);
    };
  }, [accessToken, dispatch, user?._id, fetchRooms]);

  useEffect(() => { 
    if (activeRoomId) { 
      fetchMessages(activeRoomId); 
      socketService.emit('joinRoom', { roomId: activeRoomId }); 
    } 
  }, [activeRoomId, fetchMessages]);

  useEffect(() => { 
    if (!isChatSearching) scrollToBottom(); 
  }, [roomMessages, activeRoomId, isChatSearching, typingUsers, scrollToBottom]);

  const activeRoom = useMemo(() => rooms.find(r => r._id === activeRoomId), [rooms, activeRoomId]);

  const typingUserNames = useMemo(() => {
    const ids = activeRoomId ? typingUsers[activeRoomId] || [] : [];
    if (ids.length === 0) return [];
    
    return ids.map(uid => {
      const p = activeRoom?.participants.find(part => {
        const pid = typeof part === 'string' ? part : part._id;
        return pid === uid;
      });
      return (p && typeof p === 'object' && p.name) ? p.name : 'Someone';
    });
  }, [activeRoom, typingUsers, activeRoomId]);

  const startPrivateChat = async (targetUser: User) => {
    const existingRoom = rooms.find(r => 
      r.type === 'private' && 
      r.participants.some(p => (typeof p === 'string' ? p : p._id) === targetUser._id)
    );

    if (existingRoom) {
      dispatch(setActiveRoom(existingRoom._id));
      setSearchQuery('');
      return;
    }

    const loadingToast = toast.loading(`Connecting with ${targetUser.firstname}...`);
    try {
      const newRoom = await api.post<Room>('/room', {
        name: targetUser.firstname,
        type: 'private',
        participants: [targetUser._id]
      });
      await fetchRooms();
      dispatch(setActiveRoom(newRoom._id));
      setSearchQuery('');
      toast.success('Chat started', { id: loadingToast });
    } catch (err) {
      toast.error('Failed to create chat', { id: loadingToast });
    }
  };

  const handleSendMessage = async (customContent?: string, customType: MessageType = MessageType.TEXT) => {
    const currentActiveRoomId = activeRoomId;
    const content = customContent || messageInput.trim();
    if (!content || !currentActiveRoomId) return;

    if (!customContent) setMessageInput('');
    setShowEmojiPicker(false);

    try {
      const payload: any = { roomId: currentActiveRoomId, content };
      if (customType !== MessageType.TEXT) payload.type = customType;
      await api.post('/messages', payload);
    } catch (error) { 
      toast.error('Failed to send message'); 
      if (!customContent) setMessageInput(content); 
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) { toast.error('File too large (Max 100MB)'); return; }

    setIsUploading(true);
    const uploadToast = toast.loading(`Uploading ${file.name}...`);
    try {
      const response = await api.upload(file);
      const { url, mimeType } = response;
      let type: MessageType = MessageType.FILE;
      if (mimeType.startsWith('image/')) type = MessageType.IMAGE;
      else if (mimeType.startsWith('video/')) type = MessageType.VIDEO;
      else if (mimeType.startsWith('audio/')) type = MessageType.AUDIO;
      await handleSendMessage(url, type);
      toast.success('Uploaded!', { id: uploadToast });
    } catch (error: any) {
      toast.error('Upload failed', { id: uploadToast });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const filteredRooms = useMemo(() => {
    if (!searchQuery.trim()) return rooms;
    return rooms.filter(r => r.name?.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [rooms, searchQuery]);

  const currentMessages = useMemo(() => !chatSearchQuery.trim() ? roomMessages : roomMessages.filter(m => m.content.toLowerCase().includes(chatSearchQuery.toLowerCase())), [roomMessages, chatSearchQuery]);

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-white text-gray-900 relative antialiased select-none">
      <aside className={`${activeRoomId ? 'hidden md:flex' : 'flex'} w-full md:w-80 lg:w-96 border-r border-gray-200 flex-col bg-white z-20`}>
        <div className="p-4 flex items-center justify-between border-b border-gray-100 bg-white/90 backdrop-blur-lg sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button onClick={() => setShowProfileMenu(true)} className="p-2.5 hover:bg-gray-100 rounded-2xl transition-all"><Menu size={22} className="text-gray-600" /></button>
            <h1 className="font-black text-2xl tracking-tighter text-[#24A1DE] italic">BARTA</h1>
          </div>
          <button onClick={() => setIsCreateModalOpen(true)} className="p-2.5 hover:bg-gray-100 rounded-2xl text-[#24A1DE] transition-transform active:scale-90"><Plus size={24} /></button>
        </div>
        <div className="px-4 py-3">
          <div className="relative group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#24A1DE] transition-colors" size={18} />
            <input 
              type="text" 
              placeholder="Search chats or people..." 
              className="w-full pl-11 pr-4 py-3 bg-gray-100/80 rounded-2xl border-2 border-transparent focus:border-[#24A1DE]/20 focus:bg-white outline-none transition-all text-sm font-semibold" 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            )}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="px-5 py-2.5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2">
            <MessageSquare size={10} /> {searchQuery ? 'Matching Conversations' : 'Recent Chats'}
          </div>
          {filteredRooms.length === 0 && !searchQuery ? (
              <div className="flex flex-col items-center justify-center p-10 text-gray-400 opacity-60 text-center">
                  <ImageIcon size={40} className="mb-2" />
                  <p className="text-xs font-bold">No active conversations.<br/>Search users to start chatting!</p>
              </div>
          ) : filteredRooms.map(room => (
            <RoomItem key={room._id} room={room} isActive={activeRoomId === room._id} isTyping={(typingUsers[room._id]?.length || 0) > 0} onClick={() => dispatch(setActiveRoom(room._id))} />
          ))}

          {searchQuery.trim().length >= 2 && (
            <div className="mt-4 animate-in fade-in slide-in-from-top-2">
              <div className="px-5 py-2.5 text-[10px] font-black text-[#24A1DE] uppercase tracking-[0.2em] flex items-center justify-between">
                <span className="flex items-center gap-2"><Users size={10} /> Directory Search</span>
                {isSearchingUsers && <Loader2 size={10} className="animate-spin" />}
              </div>
              {userSearchResults.length > 0 ? (
                userSearchResults.map(u => (
                  <UserSearchResultItem key={u._id} user={u} onClick={() => startPrivateChat(u)} />
                ))
              ) : !isSearchingUsers ? (
                <div className="px-6 py-4 text-xs font-bold text-gray-400 italic">No users found matching "{searchQuery}"</div>
              ) : null}
            </div>
          )}
        </div>
      </aside>

      <main className={`${activeRoomId ? 'flex' : 'hidden md:flex'} flex-1 flex-col relative bg-[#f0f2f5] w-full z-10 h-full`}>
        {!activeRoomId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400 bg-white md:bg-[#f3f4f6] p-10 text-center">
             <div className="w-28 h-28 bg-white rounded-[40px] shadow-2xl flex items-center justify-center mb-8"><MessageSquare size={54} className="opacity-10 text-[#24A1DE]" /></div>
             <h2 className="text-3xl font-black text-gray-900 mb-3 tracking-tight">Welcome to Barta</h2>
             <p className="max-w-xs text-sm font-medium opacity-50 leading-relaxed">Connect with friends, colleagues, and community through secure real-time messaging.</p>
          </div>
        ) : (
          <>
            <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-3 md:px-6 shrink-0 z-10 shadow-sm">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <button onClick={() => dispatch(setActiveRoom(null))} className="md:hidden p-2 hover:bg-gray-100 rounded-xl -ml-2"><ChevronLeft size={28} /></button>
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#24A1DE] to-[#1483b8] flex items-center justify-center text-white font-black shrink-0 shadow-md">{activeRoom?.name?.charAt(0)}</div>
                <div className="flex-1 min-w-0">
                  <h2 className="font-bold truncate text-[16px] md:text-lg text-gray-900">{activeRoom?.name}</h2>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                    <span className="text-[11px] text-green-600 font-black tracking-tight uppercase">Encrypted Session</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => setIsChatSearching(!isChatSearching)} className={`p-2.5 rounded-xl transition-colors ${isChatSearching ? 'text-[#24A1DE] bg-blue-50' : 'text-gray-500 hover:bg-gray-100'}`}><Search size={20} /></button>
                <button className="p-2.5 hover:bg-gray-100 rounded-xl text-gray-500"><MoreVertical size={20} /></button>
              </div>
            </header>

            {isChatSearching && (
              <div className="bg-white border-b border-gray-100 p-3 animate-in slide-in-from-top duration-200">
                <div className="relative max-w-2xl mx-auto">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                  <input type="text" autoFocus placeholder="Find messages..." className="w-full pl-10 pr-10 py-2 bg-gray-50 rounded-xl border-none outline-none text-sm font-medium" value={chatSearchQuery} onChange={(e) => setChatSearchQuery(e.target.value)} />
                  {chatSearchQuery && <button onClick={() => setChatSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"><X size={16}/></button>}
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-4 bg-[#e5ddd5] bg-[url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')] custom-scrollbar">
              {currentMessages.map((msg) => (
                <MessageItem key={msg._id} msg={msg} isOwn={(typeof msg.sender === 'string' ? msg.sender : msg.sender?._id) === user?._id} isHighlighted={!!chatSearchQuery && msg.content.toLowerCase().includes(chatSearchQuery.toLowerCase())} />
              ))}
              
              {/* Active Typing Indicator */}
              {typingUserNames.length > 0 && (
                <div className="flex justify-start animate-in slide-in-from-left duration-300">
                  <div className="bg-white/90 backdrop-blur-sm px-4 py-2 rounded-2xl rounded-tl-none border border-gray-100 shadow-sm text-xs font-bold text-[#24A1DE] italic flex items-center gap-2">
                    <div className="flex gap-0.5">
                      <span className="w-1 h-1 bg-[#24A1DE] rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                      <span className="w-1 h-1 bg-[#24A1DE] rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                      <span className="w-1 h-1 bg-[#24A1DE] rounded-full animate-bounce"></span>
                    </div>
                    {typingUserNames.join(', ')} typing...
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} className="h-4" />
            </div>

            <div className="p-3 md:p-6 bg-white border-t border-gray-100">
              <div className="max-w-4xl mx-auto flex items-end gap-3">
                <div className="flex-1 relative flex items-center bg-gray-100 rounded-[24px] px-2 py-1 focus-within:bg-white focus-within:ring-4 focus-within:ring-[#24A1DE]/5 transition-all shadow-inner border border-transparent focus-within:border-gray-200">
                  {showEmojiPicker && <EmojiPicker onSelect={(emoji) => { setMessageInput(prev => prev + emoji); setShowEmojiPicker(false); if (textareaRef.current) textareaRef.current.focus(); }} onClose={() => setShowEmojiPicker(false)} />}
                  <button type="button" onClick={() => setShowEmojiPicker(!showEmojiPicker)} className={`p-2.5 rounded-full ${showEmojiPicker ? 'text-[#24A1DE] bg-blue-50' : 'text-gray-400 hover:text-[#24A1DE]'}`}><Smile size={24} /></button>
                  <textarea 
                    ref={textareaRef}
                    className="flex-1 bg-transparent border-none outline-none py-3 px-3 text-[16px] resize-none max-h-40 min-h-[44px] placeholder-gray-400 font-semibold leading-normal"
                    placeholder="Type a message..." rows={1} value={messageInput} 
                    onChange={(e) => {
                      setMessageInput(e.target.value);
                      // Emit typing more reliably with a lower threshold (1s instead of 1.5s)
                      if (activeRoomId && e.target.value.length > 0 && Date.now() - lastTypingEmit.current > 1000) {
                        socketService.emit('typing', { roomId: activeRoomId });
                        lastTypingEmit.current = Date.now();
                      }
                    }}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }}
                  />
                  <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading} className="p-2.5 text-gray-400 hover:text-[#24A1DE] transition-colors">
                    {isUploading ? <Loader2 size={24} className="animate-spin text-[#24A1DE]" /> : <Paperclip size={24} />}
                  </button>
                  <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />
                </div>
                <button onClick={() => handleSendMessage()} disabled={!messageInput.trim() && !isUploading} className="bg-[#24A1DE] text-white p-3.5 rounded-2xl shadow-xl hover:bg-[#1483b8] transition-all disabled:opacity-50 active:scale-95 shrink-0"><Send size={22} /></button>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Profile Sidebar */}
      {showProfileMenu && (
        <div className="fixed inset-0 z-[60] flex animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowProfileMenu(false)}></div>
          <div className="relative w-80 bg-white shadow-2xl animate-in slide-in-from-left duration-300 flex flex-col">
             <div className="p-10 bg-[#24A1DE] text-white">
                <div className="w-20 h-20 bg-white/20 rounded-3xl flex items-center justify-center text-white font-black text-4xl mb-4 shadow-xl border border-white/20">{user?.name?.charAt(0)}</div>
                <div className="font-black text-2xl truncate">{user?.name}</div>
                <div className="text-blue-100 text-sm font-bold opacity-80 mt-1 uppercase tracking-widest">@{user?.username}</div>
             </div>
             <div className="flex-1 py-6 px-4 space-y-2 overflow-y-auto">
                <button className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 text-gray-700 rounded-2xl transition-all font-bold group">
                  <UserIcon size={20} className="text-gray-400 group-hover:text-[#24A1DE]" />
                  <span>My Profile</span>
                </button>
                <button className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 text-gray-700 rounded-2xl transition-all font-bold group">
                  <Settings size={20} className="text-gray-400 group-hover:text-[#24A1DE]" />
                  <span>Privacy Settings</span>
                </button>
                <button onClick={() => { setShowProfileMenu(false); api.logout(); }} className="w-full flex items-center gap-4 px-5 py-4 hover:bg-red-50 text-red-600 rounded-2xl transition-all font-black">
                  <LogOut size={20} />
                  <span>Sign Out</span>
                </button>
             </div>
          </div>
        </div>
      )}

      {/* New Group Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center px-4 animate-in fade-in">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md" onClick={() => setIsCreateModalOpen(false)}></div>
          <div className="bg-white rounded-[32px] w-full max-w-sm p-8 shadow-2xl relative z-10 animate-in zoom-in-95">
             <div className="flex justify-between items-center mb-6"><h2 className="text-2xl font-black text-gray-900 tracking-tight">New Group</h2><button onClick={() => setIsCreateModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-full text-gray-400"><X size={24} /></button></div>
             <form onSubmit={async (e) => {
                e.preventDefault(); if(!newRoomName.trim()) return;
                setIsCreating(true);
                try { await api.post('/room', { name: newRoomName, type: 'group', participants: [] }); toast.success('Group Created!'); setNewRoomName(''); setIsCreateModalOpen(false); fetchRooms(); }
                catch (error) { toast.error('Creation failed'); } 
                finally { setIsCreating(false); }
             }} className="space-y-6">
                <input type="text" required autoFocus placeholder="Enter group name..." className="w-full px-6 py-4 rounded-2xl border-2 border-gray-100 focus:border-[#24A1DE] outline-none transition-all bg-gray-50 text-gray-900 font-bold" value={newRoomName} onChange={(e) => setNewRoomName(e.target.value)} />
                <button type="submit" disabled={isCreating || !newRoomName.trim()} className="w-full py-4 bg-[#24A1DE] text-white font-black rounded-2xl hover:bg-[#1483b8] transition-all shadow-xl disabled:opacity-50 active:scale-95 flex items-center justify-center gap-2">
                  {isCreating ? <Loader2 className="animate-spin" size={20} /> : <Plus size={20} />}
                  <span>{isCreating ? 'Creating...' : 'Create Group'}</span>
                </button>
             </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
