# Websitework — Kylie Chat

A simple chat website. Visitors message the admin, and the admin answers everyone from one inbox. They can send text, pictures, videos and voice messages.

- **Visitors** sign up or log in, then chat with the admin.
- **Admin** opens `/admin` (not linked anywhere on the site, so bookmark it), logs in, and sees every conversation with unread counts.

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
- Admin: http://localhost:3000/admin (login: the username and password in your `.env`)

## How the server works

1. A page in `app/` calls an address such as `POST /api/messages`.
2. Nuxt runs the matching file in `server/api/`. The file name gives the address and method: `messages.post.ts` handles `POST /api/messages`.
3. That file checks who is logged in, using the login cookie from `nuxt-auth-utils`.
4. It reads or writes the database (`server/utils/db.ts`, SQLite, saved in `.data/chat.db`).
5. Pictures are saved in `.data/uploads/` and served by `server/api/uploads/[file].get.ts`.
6. Pictures are shrunk in the browser before they are sent. Videos (up to 50 MB) go up by themselves first (`server/utils/videos.ts`), written straight to disk. The server erases pictures and voice messages after 7 days and videos after 2 days (`server/utils/cleanup.ts`), except ones the admin marked **Keep**. Chat text is never erased unless `NUXT_MESSAGE_DAYS` is set.
7. Notifications: a device that taps **Turn on** is saved in the database, and `server/utils/push.ts` sends to it. On iPhone the site must be added to the Home Screen first. They need `https` (or `localhost`).
8. Forgot password: the visitor asks on `/forgot`, the admin gets a one-time code in the inbox and passes it on, and the visitor uses it to choose a new password.
9. Each chat page asks the server for new messages every 2 seconds. That's how replies appear without a reload.

| Address                                      | Who     | What it does                |
| -------------------------------------------- | ------- | --------------------------- |
| `POST /api/auth/register`                    | anyone  | Create an account           |
| `POST /api/auth/login`                       | anyone  | Log in as a visitor         |
| `POST /api/auth/admin`                       | admin   | Log in as admin             |
| `POST /api/auth/logout`                      | anyone  | Log out                     |
| `POST /api/auth/forgot`                      | anyone  | Ask the admin for a code    |
| `POST /api/auth/reset`                       | anyone  | Set a new password by code  |
| `POST /api/push/device`                      | both    | Turn on notifications       |
| `GET  /api/admin/resets`                     | admin   | Who forgot their password   |
| `POST /api/admin/resets/:id`                 | admin   | Make a one-time code        |
| `GET  /api/messages`                         | visitor | Read my chat with the admin |
| `POST /api/messages`                         | visitor | Send text and/or a picture  |
| `POST /api/uploads/video`                    | both    | Upload a video to send      |
| `GET  /api/admin/conversations`              | admin   | The inbox                   |
| `GET  /api/admin/conversations/:id/messages` | admin   | Open one person's chat      |
| `POST /api/admin/conversations/:id/messages` | admin   | Reply to that person        |
| `POST /api/admin/messages/:id/keep`          | admin   | Keep a message, or stop     |

## Hosting it later

Messages and pictures are saved on the server's disk (`.data/`). So pick a host that **keeps files between restarts**:

- Railway (add a volume), Render (add a disk), Fly.io (add a volume), or any small VPS.
- Vercel and Netlify wipe the disk, so they won't keep your chats without changes.

Steps on any of them:

1. Build command: `npm run build`
2. Start command: `npm start`
3. Set these settings (environment variables):
   - `NUXT_ADMIN_USERNAME`: your admin username
   - `NUXT_ADMIN_PASSWORD`: a strong password
   - `NUXT_APP_SECRET`: a long random secret (`openssl rand -base64 32`)
   - `NUXT_PICTURE_DAYS`, `NUXT_VIDEO_DAYS` and `NUXT_MESSAGE_DAYS` (optional): days before erasing. Pictures and voice messages: 7 if not set. Videos: 2 if not set. Messages: never if not set. 0 means never
   - `NUXT_DAILY_PICTURES` (optional): most pictures one visitor can send in 24 hours, no limit if not set
4. Make sure the `.data` folder is on the disk or volume that persists. On Railway, set the volume's mount path to `/app/.data`.

Needs Node.js 22.13 or newer (the database uses Node's built-in `node:sqlite`).
