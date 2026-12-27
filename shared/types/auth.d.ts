// What we keep inside the login cookie for each person.
declare module '#auth-utils' {
  interface User {
    id: number // 0 for the admin
    name: string
    role: 'user' | 'admin'
    manager?: boolean // the management login: an admin who also sees players' email and phone
    loggedInAt?: number // admin logins: when they logged in, so they end after 1 week
  }
}

export {}
