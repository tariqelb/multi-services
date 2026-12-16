# MultiServices — One platform for everyday life in Morocco

A full-stack MERN platform (web + Android app) that brings together **property, vehicles, daily workers, taxis, transporters, delivery men, service companies and restaurants** in one place. Available in **Arabic, French and English** (with full RTL support), in light and dark mode.

🌐 **Live:** https://multi-services-frontend.vercel.app

---

## ✨ Features

### Services
| Service | What users can do |
|---|---|
| 🏠 **Property** | Publish and search properties for sale/rent, roommate listings, saved searches & alerts, map view, external listings from other Moroccan sites mixed in |
| 🚗 **Vehicles** | Cars, motorbikes, bikes and spare parts; alerts for new matching vehicles |
| 👷 **Daily workers** | Find and hire workers by trade and city, worker profiles and portfolios |
| 🚕 **Taxi driver** | Ask for a taxi (city, intercity, shared trips, parcels); drivers go online, receive nearby requests in real time and send their price; the client chooses; live ride tracking |
| 🚚 **Transporter** | Moving and transport requests, return-trip alerts for routes |
| 🛵 **Delivery man** | Delivery requests (parcels, food, "buy for me"), offers, delivery codes and photo proofs |
| 🏢 **Services & companies** | Company profiles, deals and portfolio |
| 🍔 **Snacks & restaurants** | Restaurant pages, menus and visits |

### Highlights
- **Real-time requests** (Socket.IO): new requests appear without refresh, with a ring tone for drivers and delivery men.
- **Suggested prices:** taxi drivers and delivery men set their rates once (per km, minimum, night, urgent, load size…), and every request comes with a suggested price they can send or change.
- **Notifications:** in-app bell plus phone notifications (Firebase Cloud Messaging), even when the app is closed. Email alerts are optional.
- **Sharing:** every item has a share link with a rich preview (WhatsApp, Facebook…). On a phone with the app installed, the link opens the app.
- **Accounts:** email/password and Google sign-in, verified phone/WhatsApp, public profiles, reviews and ratings.
- **Settings by category:** account, notifications, my services, public profile, appearance. Each setting explains what it does when it is on or off.
- **Admin panel:** users, visits and journeys, reviews, publication checks, share statistics, roles and access.
- **Installable web app (PWA)** and **dark mode** (automatic, light or dark).

### 📱 Android app (Capacitor)
- **Push notifications** with a special ring tone for ride and delivery requests.
- **Background location:** online drivers and available delivery men keep sharing their position with the phone locked; live tracking during a ride.
- **Camera & gallery:** take a photo or pick several from the gallery for any photo field; photos are resized and compressed before upload.
- **App links:** website links open the app on the right page.
- **App polish:** no-internet screen, pull to refresh, "press back again to leave", screen stays on during a ride or delivery.

---

## 🚀 Tech Stack

### Frontend
- **React 19** (Vite) and **React Router**
- **Redux Toolkit**
- **Material UI (MUI)** and **Tailwind CSS**, RTL with `stylis-plugin-rtl`
- **i18next** (Arabic, French, English)
- **Axios** and **Socket.IO client**
- **MapLibre GL / MapTiler** and **Google Maps**, **Recharts**
- **Capacitor 7** (Android): push notifications, background geolocation, camera, status bar, splash screen

### Backend
- **Node.js** and **Express** (ES modules)
- **MongoDB** and **Mongoose**
- **Socket.IO** (real-time requests and notifications)
- **Multer** and **Cloudinary** (image uploads)
- **JWT** and **Google sign-in** (authentication)
- **Firebase Cloud Messaging** HTTP v1 (push notifications, no SDK)
- **Nodemailer** (emails), **node-cron** (scheduled jobs: expiries, digests, external listings)

### Hosting
- **Frontend:** Vercel
- **Backend:** Back4App (container)
- **Database:** MongoDB Atlas

---

## 🛠️ Project Structure

```text
├── backend/
│   ├── apps/                # One folder per service, kept separate
│   │   ├── main/            # Shared: auth, users, notifications, push, share links, settings
│   │   ├── property/        # Property, roommates, alerts, visits, external listings
│   │   ├── vehicles/        # Vehicles and spare parts
│   │   ├── workers/         # Daily workers
│   │   ├── driver/          # Taxi drivers, rides, parcels, shared trips, prices
│   │   ├── transporter/     # Transporters and trips
│   │   ├── courier/         # Delivery men and delivery requests
│   │   ├── company/         # Services & companies
│   │   └── restaurant/      # Snacks & restaurants
│   │       └── (each: controllers/, models/, routes/, services/, utils/)
│   ├── config/              # Database, allowed origins (CORS)
│   ├── app.js               # Express app
│   └── server.js            # Server entry point (HTTP + Socket.IO)
│
└── frontend/
    ├── android/             # Capacitor Android project
    ├── public/              # PWA files, icons, .well-known/assetlinks.json
    ├── scripts/             # android-setup.mjs and other helper scripts
    └── src/
        ├── Apps/            # One folder per service (Property, Driver, Delivery…)
        ├── Components/      # Shared components (Settings, Users, Visits, Home…)
        ├── native/          # Android app features (push, location, camera, links…)
        ├── i18n/            # Translations (ar, fr, en)
        ├── theme/           # MUI theme, light/dark colors
        ├── api/             # Axios instance
        └── redux/           # Store and slices
```

---

## ⚙️ How to Run the App

### 1. Clone the repository
```bash
git clone <your-repository-url>
cd <repository-folder>
```

### 2. Backend
```bash
cd backend
npm install
```

Create `backend/.env`. The main variables are below; the others are optional.
```env
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/multi-services
JWT_SECRET=change-me
FRONTEND_URL=http://localhost:5173
FRONTEND_URLS=http://localhost:5173,https://your-site.vercel.app

# Images
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Google sign-in
GOOGLE_CLIENT_ID=

# Email
SMTP_USER=
EMAIL_FROM=

# Phone notifications (Firebase service account; the key can be split in FIREBASE_PRIVATE_KEY_1..N)
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=

# WhatsApp / SMS alerts are paused by default (verification codes still work)
WHATSAPP_ALERTS=false
SMS_ALERTS=false
```

Start the server:
```bash
npm run dev      # or: npm start
```
The API runs at `http://localhost:3000/api`.

### 3. Frontend
```bash
cd frontend
npm install
```

Create `frontend/.env`:
```env
VITE_API_URL=http://localhost:3000/api
VITE_SOCKET_URL=http://localhost:3000
VITE_SITE_URL=http://localhost:5173
VITE_GOOGLE_CLIENT_ID=
VITE_GOOGLE_MAPS_API_KEY=
VITE_MAPTILER_API_KEY=
```

Start Vite:
```bash
npm run dev
```
The app opens at `http://localhost:5173`.

### 4. Android app (optional)
You need **Android Studio**. Create `frontend/.env.android` (see `.env.android.example`) with your online API URL and site URL, and add `android/app/google-services.json` from Firebase. Then:
```bash
npm run android:setup   # permissions, notification channels, app links
npm run android:sync    # build the web app and copy it into Android
npm run android:open    # open in Android Studio, then ▶ Run
```

> ⚠️ Never commit `.env` files or the Firebase **service account** JSON. `google-services.json` is safe to commit.

---

## 📄 License

This project is private. All rights reserved.
