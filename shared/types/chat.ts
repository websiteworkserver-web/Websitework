export interface ChatMessage {
  id: number
  sender: 'user' | 'admin'
  text: string
  image: string | null // URL of the picture, if one was sent
  createdAt: number // milliseconds since 1970
  kept?: boolean // true if it is never erased (only the admin is told)
}

// Someone who forgot their password
export interface ResetRequest {
  userId: number
  name: string
  username: string
}

export interface Conversation {
  userId: number
  name: string
  lastText: string
  lastAt: number
  unread: number // messages from this user the admin has not opened yet
  typing: boolean // this visitor is typing right now
}
