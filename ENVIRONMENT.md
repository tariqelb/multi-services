# Environment variables

All the variables read by the application, what they do and their default value.

- **Backend**: put them in `backend/.env` (never commit this file). On the host (Render, Railway...), add them in the service's "Environment" settings.
- **Frontend**: put them in `frontend/.env` (or in Vercel > Project > Settings > Environment Variables). Only the variables that start with `VITE_` are visible to the frontend. They are read **when you build**, so rebuild or redeploy after a change.
- A boolean is enabled only with the exact text `true` (or disabled only with `false`, see each line).
- A cron is 5 fields: `minute hour day-of-month month day-of-week`, in the server's time zone (usually UTC on hosts). Example: `0 8 * * *` = every day at 08:00.

Legend: **Required** = the app does not work without it · **Recommended** = a feature is off or degraded without it · **Optional** = the default is fine.

---

## Backend (`backend/.env`)

### Server and security

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `PORT` | Optional | `3000` | Port of the Express server and socket.io. Hosts usually set it themselves. |
| `NODE_ENV` | Recommended | none (development) | Set `production` on the server. In production the local Vite addresses (localhost:5173...) are no longer allowed by CORS, errors are less detailed, and the outbound IP is printed at start-up. |
| `MONGODB_URI` | **Required** | none | MongoDB connection string, e.g. `mongodb+srv://user:password@cluster.mongodb.net/multiservices`. The server stops if it is missing. On MongoDB Atlas, allow the server's IP in "Network Access". |
| `JWT_SECRET` | **Required** | none | Secret used to sign the login tokens (valid 24 h) and to check socket connections. A long random string (e.g. `openssl rand -hex 32`). Changing it logs out every user. |
| `FRONTEND_URL` | **Required** in production | `https://multi-services-frontend.vercel.app` in some links | Address of the website, without a trailing `/`. Used for CORS, and for the links in emails, SMS and WhatsApp messages (reset password, alerts, taxi requests). |
| `FRONTEND_URLS` | Optional | none | Several allowed website addresses for CORS, separated by commas (e.g. `https://your-site.vercel.app,https://www.your-domain.ma`). Added to `FRONTEND_URL`. |
| `AUTH_DEBUG` | Optional | off | `true` prints why a request was refused by the login check. For debugging only. |
| `SHOW_OUTBOUND_IP` | Optional | off | `true` prints the server's public IP at start-up outside production (to allow it in MongoDB Atlas). Always done in production. |

### Google sign-in

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `GOOGLE_CLIENT_ID` | Optional | none | OAuth client ID from Google Cloud Console. Needed for "Sign in with Google". Must be the same value as `VITE_GOOGLE_CLIENT_ID` in the frontend. Several IDs can be separated by commas. |

### Images (Cloudinary)

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `CLOUDINARY_CLOUD_NAME` | **Required** | none | Your Cloudinary cloud name. All uploaded photos (properties, vehicles, workers, taxis, profiles) go to Cloudinary. |
| `CLOUDINARY_API_KEY` | **Required** | none | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | **Required** | none | Cloudinary API secret. |

### Email (SMTP)

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `SMTP_HOST` | Recommended | none | SMTP server, e.g. `smtp.gmail.com`. Without the 4 SMTP variables no email is sent (password reset, verification code, alerts, request digests). |
| `SMTP_PORT` | Recommended | none | `465` (secure SSL) or `587` (STARTTLS). |
| `SMTP_USER` | Recommended | none | SMTP login (often the sender email). |
| `SMTP_PASS` | Recommended | none | SMTP password. For Gmail, an "App password", not your normal password. |
| `EMAIL_FROM` | Optional | value of `SMTP_USER` | Sender shown in the emails, e.g. `MultiServices <no-reply@your-domain.ma>`. |

### SMS (EnvoiSMS)

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `ENVOISMS_API_KEY` | Recommended | none | API key of EnvoiSMS (Morocco). Needed for phone verification codes and SMS alerts. Without it, no SMS is sent. |
| `ENVOISMS_BASE_URL` | Optional | `https://api.envoisms.ma/v1` | API address of EnvoiSMS. |
| `ENVOISMS_ROOMMATE_ALERT_TEMPLATE_EN` | Optional | `roommate_alert` | Only used by the test script `apps/main/scripts/test-whatsapp.js`. |

### WhatsApp (Meta Cloud API)

WhatsApp alerts are sent only when the 3 first variables are set.

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `WHATSAPP_TOKEN` | Optional | none | Permanent access token of your Meta app (WhatsApp Business). |
| `WHATSAPP_PHONE_NUMBER_ID` | Optional | none | "Phone number ID" of your WhatsApp Business number (not the phone number itself). |
| `WHATSAPP_ALERT_TEMPLATE` | Optional | none | Name of the approved message template used for alerts (property, vehicle, worker jobs and taxi requests). |
| `WHATSAPP_TEMPLATE_LANGUAGES` | Optional | `fr` | Languages in which the template is approved, separated by commas (e.g. `fr,ar,en`). The user's language is used when it is in the list, otherwise the first one. |
| `WHATSAPP_API_VERSION` | Optional | `v21.0` | Version of the Graph API. |

### Taxi driver service

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `DRIVER_JOBS_ENABLED` | Optional | on | `false` stops the job that expires old taxi requests and offers. |
| `DRIVER_EXPIRY_CRON` | Optional | `* * * * *` (every minute) | When that job runs. Keep it short: a "now" request lasts 10 minutes. |
| `DRIVER_SMS_ALERTS` | Optional | off | `true` also sends an SMS to the taxi drivers who turned SMS alerts on when a client asks for a taxi (needs `ENVOISMS_API_KEY`; SMS costs money). WhatsApp alerts only need the WhatsApp variables. |

### Daily worker service

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `WORKER_JOBS_ENABLED` | Optional | on | `false` stops the job-request digest and expiry jobs. |
| `WORKER_JOBS_DIGEST_CRON` | Optional | `15 8 * * *` | When workers receive the digest of new jobs. |
| `WORKER_JOBS_EXPIRY_CRON` | Optional | `45 2 * * *` | When old job requests are closed. |
| `WORKER_EXTERNAL_PROFILES_NIGHTLY_COLLECT` | Optional | off | `true` collects worker profiles from other websites every night. |
| `WORKER_EXTERNAL_PROFILES_COLLECT_CRON` | Optional | `0 2 * * *` | When that collection runs. |
| `WORKER_EXTERNAL_PROFILES_NIGHTLY_COUNT` | Optional | `30` | How many new profiles per website and per night. |
| `WORKER_EXTERNAL_PROFILES_WEEKLY_CHECK` | Optional | off | `true` checks every week that the collected profiles still exist. |
| `WORKER_EXTERNAL_PROFILES_CHECK_CRON` | Optional | `0 5 * * 0` (Sunday 05:00) | When that check runs. |

### Property service

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `LISTING_EXPIRY_ENABLED` | Optional | on | `false` stops the expiry of old property listings. |
| `LISTING_EXPIRY_DAYS` | Optional | `60` | A listing expires after this many days without update. |
| `LISTING_EXPIRY_REMINDER_DAYS` | Optional | `7` | The owner is reminded this many days before. |
| `LISTING_EXPIRY_CRON` | Optional | `0 9 * * *` | When the expiry job runs. |
| `EXTERNAL_LISTINGS_NIGHTLY_COLLECT` | Optional | off | `true` collects listings from other real-estate websites every night (00:00). |
| `EXTERNAL_LISTINGS_NIGHTLY_COUNT` | Optional | `30` | How many new listings per website and per night. |
| `EXTERNAL_LISTINGS_WEEKLY_CHECK` | Optional | off | `true` checks every week that collected listings are still online. |
| `EXTERNAL_LISTINGS_CHECK_CRON` | Optional | `0 3 * * 0` (Sunday 03:00) | When that check runs. |

### Vehicles service

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `VEHICLE_EXTERNAL_LISTINGS_NIGHTLY_COLLECT` | Optional | off | `true` collects vehicles from other websites every night. |
| `VEHICLE_EXTERNAL_LISTINGS_COLLECT_CRON` | Optional | `0 1 * * *` | When that collection runs. |
| `VEHICLE_EXTERNAL_LISTINGS_NIGHTLY_COUNT` | Optional | `30` | How many new vehicles per website and per night. |
| `VEHICLE_EXTERNAL_LISTINGS_WEEKLY_CHECK` | Optional | off | `true` checks every week that collected vehicles are still online. |
| `VEHICLE_EXTERNAL_LISTINGS_CHECK_CRON` | Optional | `0 4 * * 0` (Sunday 04:00) | When that check runs. |

### Requests (property and vehicles "Post a request")

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `REQUESTS_JOBS_ENABLED` | Optional | on | `false` stops the digest and expiry jobs of requests. |
| `REQUESTS_DIGEST_CRON` | Optional | `0 8 * * *` | When publishers receive the digest of new requests. |
| `REQUESTS_EXPIRY_CRON` | Optional | `30 2 * * *` | When old requests are closed. |

### External search (all services)

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `BRAVE_SEARCH_API_KEY` | Optional | none | Brave Search API key. When set, the live "external listing / other websites" search also asks a search engine for websites that have no direct connector. |
| `BRAVE_SEARCH_MAX_SITES` | Optional | `6` | Maximum number of websites searched that way per search. `0` disables it. |

### Minimal backend `.env`

```env
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/multiservices
JWT_SECRET=change-me-to-a-long-random-string
FRONTEND_URL=https://your-site.vercel.app
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=you@gmail.com
SMTP_PASS=app-password
```

---

## Frontend (`frontend/.env`)

| Variable | Required? | Default | What it does |
|---|---|---|---|
| `VITE_API_URL` | **Required** in production | `/api` (axios), `http://localhost:3000` in some image links | Address of the backend API **ending with `/api`**, e.g. `https://your-backend.onrender.com/api`. Images and public links use the same server address. |
| `VITE_SOCKET_URL` | **Required** in production | `http://localhost:3000` | Address of the backend **without** `/api`, e.g. `https://your-backend.onrender.com`. Used for live notifications, chat and the taxi ride updates. If it is wrong, taxi drivers do not receive requests live. |
| `VITE_MAPTILER_API_KEY` | Recommended | none | MapTiler key for all the maps (find on map, taxi ride map, pickers). Without it maps are empty. |
| `VITE_MAPTILER_MAP_ID` | Optional | `streets-v4` | MapTiler map style (e.g. `streets-v2`, `basic-v2`, or the ID of your custom map). |
| `VITE_GOOGLE_CLIENT_ID` | Optional | none | Google OAuth client ID. Without it the "Sign in with Google" button is hidden. Same value as the backend's `GOOGLE_CLIENT_ID`. |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional | none | When set, the location picker uses an interactive Google map instead of a link to Google Maps. |

### Minimal frontend `.env`

```env
VITE_API_URL=https://your-backend.onrender.com/api
VITE_SOCKET_URL=https://your-backend.onrender.com
VITE_MAPTILER_API_KEY=your-maptiler-key
```

### Local development

```env
# backend/.env
MONGODB_URI=mongodb://127.0.0.1:27017/multiservices
JWT_SECRET=dev-secret
FRONTEND_URL=http://localhost:5173

# frontend/.env
VITE_API_URL=http://localhost:3000/api
VITE_SOCKET_URL=http://localhost:3000
VITE_MAPTILER_API_KEY=your-maptiler-key
```
