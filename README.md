# Websitework — Live Chat

A simple chat website. Visitors message the admin, and the admin answers everyone from one inbox. They can send text and pictures.

- **Visitors** can continue as a guest (typing a name is optional), sign up, or log in.
- **Admin** logs in at `/admin/login` and sees every conversation, with unread counts.

Built with **Nuxt 4** (Vue) and **Tailwind CSS 4**. One project holds both halves:

| Folder    | What it is                                               |
| --------- | -------------------------------------------------------- |
| `app/`    | Frontend: the pages people see in the browser            |
| `server/` | Backend: the API, the database and the uploaded pictures |
| `shared/` | Types that both halves use (what a message looks like)   |

## Run it on your computer

```bash
npm install
cp .env.example .env    # then set your admin username, password and secret
npm run dev
```

- Visitors: http://localhost:3000
- Admin: http://localhost:3000/admin/login

## How the server works

1. A page in `app/` calls an address such as `POST /api/messages`.
2. Nuxt runs the matching file in `server/api/`. The file name gives the address and method: `messages.post.ts` handles `POST /api/messages`.
3. That file checks who is logged in, using the login cookie from `nuxt-auth-utils`.
4. It reads or writes the database (`server/utils/db.ts`, SQLite, saved in `.data/chat.db`).
5. Pictures are saved in `.data/uploads/` and served by `server/api/uploads/[file].get.ts`.
6. Each chat page asks the server for new messages every 2 seconds. That's how replies appear without a reload.

| Address                                      | Who     | What it does                |
| -------------------------------------------- | ------- | --------------------------- |
| `POST /api/auth/guest`                       | anyone  | Start chatting as a guest   |
| `POST /api/auth/register`                    | anyone  | Create an account           |
| `POST /api/auth/login`                       | anyone  | Log in as a visitor         |
| `POST /api/auth/admin`                       | admin   | Log in as admin             |
| `POST /api/auth/logout`                      | anyone  | Log out                     |
| `GET  /api/messages`                         | visitor | Read my chat with the admin |
| `POST /api/messages`                         | visitor | Send text and/or a picture  |
| `GET  /api/admin/conversations`              | admin   | The inbox                   |
| `GET  /api/admin/conversations/:id/messages` | admin   | Open one person's chat      |
| `POST /api/admin/conversations/:id/messages` | admin   | Reply to that person        |

## Hosting it later

Messages and pictures are saved on the server's disk (`.data/`). So pick a host that **keeps files between restarts**:

- Railway (add a volume), Render (add a disk), Fly.io (add a volume), or any small VPS.
- Vercel and Netlify wipe the disk, so they won't keep your chats without changes.

Steps on any of them:

1. Build command: `npm run build`
2. Start command: `node .output/server/index.mjs`
3. Set these settings (environment variables):
   - `NUXT_ADMIN_USERNAME`: your admin username
   - `NUXT_ADMIN_PASSWORD`: a strong password
   - `NUXT_APP_SECRET`: a long random secret (`openssl rand -base64 32`)
4. Make sure the `.data` folder is on the disk or volume that persists.

Needs Node.js 22.13 or newer (the database uses Node's built-in `node:sqlite`).
