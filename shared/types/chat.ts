// The six quick reactions, like Messenger.
export const REACTIONS = ['❤️', '😆', '😮', '😢', '😡', '👍'] as const

// A short look at the message someone replied to, shown above the reply.
export interface ReplyPreview {
  id: number
  sender: 'user' | 'admin'
  text: string
  image: string | null
  audio: boolean // it was a voice message
  video?: boolean // it was a video (image is then its still)
  unsent: boolean // it was deleted for everyone since
}

export interface ChatMessage {
  id: number
  sender: 'user' | 'admin'
  text: string
  image: string | null // URL of the picture, if one was sent
  audio?: string | null // URL of the voice message, if this is one
  audioMs?: number // how long the voice message is
  wave?: number[] // loudness bars (0-9) to draw the voice message
  video?: string | null // URL of the video, if this is one
  videoPoster?: string | null // URL of a still from the video, shown before it plays
  videoMs?: number // how long the video is
  videoRatio?: number // width ÷ height
  createdAt: number // milliseconds since 1970
  kept?: boolean // true if it is never erased (only the admin is told)
  unsent?: boolean // the sender deleted it for everyone: show "unsent a message" instead
  removed?: boolean // the reader deleted it for themselves: take it off the screen
  replyTo?: ReplyPreview // the message this one answers
  reactions?: { user?: string, admin?: string } // each side can leave one emoji
  forwarded?: boolean // copied here from another chat
  edited?: boolean // the sender changed the words after sending
  progress?: number // only in the browser: how much of a video has gone up so far, 0-100
  pending?: boolean // only in the browser: shown at once while it is still on its way to the server
  key?: number // only in the browser: keeps the bubble the same on screen when the sent copy replaces the pending one
}

// Someone who forgot their password
export interface ResetRequest {
  userId: number
  name: string
  username: string
}

export interface Conversation {
  userId: number
  name: string // the admin's nickname for them if there is one, otherwise their own name
  realName: string // the name on their account
  nickname: string | null
  photo?: string | null // their profile photo, if they added one
  email?: string | null // only sent to the management login
  phone?: string | null
  lastText: string
  lastAt: number
  unread: number // messages from this user the admin has not opened yet
  markedUnread?: boolean // staff marked the chat unread to come back to it (and nothing new is unread)
  typing: boolean // this visitor is typing right now
  invited: number // friends who got an account through this visitor's invite link
}

// A friend who asked for an account through someone's invite link
export interface AccountRequest {
  id: number
  name: string
  contact: string // phone or WhatsApp
  email: string // empty unless the management login asks
  hasEmail: boolean // they gave one, so the new account can use it without staff seeing it
  invitedBy: string | null // name of the visitor who sent the link
  createdAt: number
}

// One of the admin's saved pictures (Materials).
export interface Material {
  id: number
  image: string // address to show it
  createdAt: number
}
