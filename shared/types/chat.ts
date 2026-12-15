export interface ChatMessage {
  id: number
  sender: 'user' | 'admin'
  text: string
  image: string | null // URL of the picture, if one was sent
  createdAt: number // milliseconds since 1970
}

export interface Conversation {
  userId: number
  name: string
  guest: boolean
  lastText: string
  lastAt: number
  unread: number // messages from this user the admin has not opened yet
}
