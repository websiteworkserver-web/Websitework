export interface ChatMessage {
  id: number
  sender: 'user' | 'admin'
  text: string
  image: string | null // URL of the picture, if one was sent
  audio?: string | null // URL of the voice message, if this is one
  audioMs?: number // how long the voice message is
  wave?: number[] // loudness bars (0-9) to draw the voice message
  createdAt: number // milliseconds since 1970
  kept?: boolean // true if it is never erased (only the admin is told)
  unsent?: boolean // the sender deleted it for everyone: show "unsent a message" instead
  removed?: boolean // the reader deleted it for themselves: take it off the screen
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
