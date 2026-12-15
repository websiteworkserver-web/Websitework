// What we keep inside the login cookie for each person.
declare module '#auth-utils' {
  interface User {
    id: number // 0 for the admin
    name: string
    role: 'user' | 'admin'
    guest: boolean
  }
}

export {}
