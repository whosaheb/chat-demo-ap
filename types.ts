
export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  VIDEO = 'video',
  FILE = 'file',
  AUDIO = 'audio',
}

export interface User {
  _id: string;
  firstname: string;
  lastname: string;
  email: string;
  about?: string;
  birthday?: string;
  phoneNumber?: number;
  gender?: 'male' | 'female' | 'transgender';
  profilePicture?: string;
  onlineStatus?: 'Online' | 'Offline' | 'Away' | 'Busy';
  lastSeen?: string;
  interests?: Interest[];
  createdAt: string;
  updatedAt: string;
}

export interface Interest {
  _id: string;
  name: string;
  description?: string;
}

export interface Attachment {
  type: 'image' | 'video' | 'file';
  url: string;
  name: string;
  size: number;
  mimeType: string;
  nextcloudId?: string;
}

export interface Message {
  _id: string;
  roomId: string;
  content: string;
  type: MessageType;
  sender: string | User;
  attachments?: Attachment[];
  deletedBy?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Room {
  _id: string;
  name: string;
  description?: string;
  type: 'private' | 'group';
  participants: (string | User)[];
  createdBy: string;
  lastMessage?: Message;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
