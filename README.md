# Offline-First Disaster Communication App

A comprehensive emergency communication platform designed for disaster-hit and rural areas where internet connectivity is unreliable. Features offline-first architecture with SMS fallback capability.

## Features

- **Offline-First PWA**: Works without internet, syncs when connected
- **SOS Alerts**: One-tap emergency alerts with GPS location
- **SMS Fallback**: Automatic SMS when offline for extended periods
- **Real-time Sync**: Background sync with cloud when back online
- **NGO Admin Dashboard**: Monitor alerts, manage responders, view analytics
- **Mock SMS Gateway**: Development-ready SMS simulation (easily swap to Twilio)

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      USER PWA                                │
│  [SOS Button] [Messages] [Offline Queue (IndexedDB)]        │
│                    ↓                                         │
│              [Service Worker + Background Sync]              │
└─────────────────────────────────────────────────────────────┘
                           │
            ┌──────────────┼──────────────┐
            ▼              ▼              ▼
      [REST API]    [SMS Gateway]   [WebSocket]
            │              │              │
            └──────────────┼──────────────┘
                           ▼
              ┌─────────────────────────┐
              │    FastAPI Backend      │
              │   + Mock SMS Gateway    │
              └─────────────────────────┘
                           │
                           ▼
              ┌─────────────────────────┐
              │       Supabase          │
              │  PostgreSQL + Auth +    │
              │  Real-time Subscriptions│
              └─────────────────────────┘
```

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend PWA | React + Vite + vite-plugin-pwa |
| Offline Storage | Dexie.js (IndexedDB wrapper) |
| Backend | Python FastAPI |
| Database | Supabase (PostgreSQL) |
| SMS Gateway | Mock (swappable to Twilio) |
| Admin Dashboard | React + Vite |

## Project Structure

```
disaster-comm/
├── frontend/              # User-facing PWA
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── hooks/         # Custom hooks (offline, geolocation)
│   │   ├── services/      # API, SMS, sync services
│   │   ├── db/            # IndexedDB setup
│   │   └── pages/         # App pages
│   └── package.json
│
├── backend/               # FastAPI server
│   ├── app/
│   │   ├── routers/       # API endpoints
│   │   ├── services/      # SMS gateway, notifications
│   │   └── models/        # Pydantic schemas
│   └── requirements.txt
│
├── admin-dashboard/       # NGO admin interface
│   ├── src/
│   │   ├── components/    # Dashboard components
│   │   └── pages/         # Dashboard pages
│   └── package.json
│
└── supabase/
    └── schema.sql         # Database schema
```

## Quick Start

### Prerequisites

- Node.js 18+
- Python 3.10+
- Supabase account (free tier works)

### 1. Clone and Setup

```bash
cd disaster-comm
```

### 2. Setup Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt

# Create .env file
cp .env.example .env
# Edit .env with your Supabase credentials

# Run backend
uvicorn app.main:app --reload --port 8000
```

### 3. Setup Frontend PWA

```bash
cd frontend
npm install

# Create .env file
cp .env.example .env

# Run development server
npm run dev
```

### 4. Setup Admin Dashboard

```bash
cd admin-dashboard
npm install
npm run dev
```

### 5. Setup Supabase Database

1. Create a new Supabase project
2. Go to SQL Editor
3. Run the contents of `supabase/schema.sql`
4. Copy your project URL and anon key to `.env` files

## API Endpoints

### SOS Alerts
- `POST /api/sos` - Create SOS alert
- `GET /api/sos` - List alerts (with filters)
- `PATCH /api/sos/{id}` - Update alert status

### Messages
- `POST /api/messages` - Send message
- `GET /api/messages` - Get messages
- `POST /api/messages/broadcast` - Admin broadcast

### SMS Gateway
- `POST /api/sms/send` - Send SMS (mock)
- `POST /api/sms/inbound` - Receive inbound SMS
- `GET /api/sms/status/{id}` - Check SMS status

### Admin
- `GET /api/admin/dashboard` - Dashboard data
- `POST /api/admin/assign` - Assign responder
- `GET /api/admin/analytics` - Analytics data

### Sync
- `POST /api/sync` - Sync offline data
- `POST /api/sync/heartbeat` - Connection heartbeat

## Offline Behavior

1. **Message Queue**: Messages stored in IndexedDB when offline
2. **Background Sync**: Auto-sync when connection restored
3. **SMS Fallback**: After 5 minutes offline with pending SOS:
   - Formats SOS as: `SOS|LAT|LNG|MESSAGE|USER_ID`
   - Triggers SMS intent or gateway

## SMS Format

Inbound SOS via SMS follows this format:
```
SOS|40.7128|-74.0060|Need help|user123
```

## Environment Variables

### Backend (.env)
```
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_anon_key
ENVIRONMENT=development
```

### Frontend (.env)
```
VITE_API_URL=http://localhost:8000
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## Deployment

### Backend (Render/Railway/Fly.io)
```bash
# Dockerfile included for containerized deployment
docker build -t disaster-comm-api ./backend
docker run -p 8000:8000 disaster-comm-api
```

### Frontend (Vercel/Netlify)
```bash
cd frontend
npm run build
# Deploy dist/ folder
```

### Admin Dashboard (Vercel/Netlify)
```bash
cd admin-dashboard
npm run build
# Deploy dist/ folder
```

## Switching to Real SMS Provider

Replace `backend/app/services/sms_gateway.py` with your provider:

### Twilio Example
```python
from twilio.rest import Client

class TwilioSMSGateway:
    def __init__(self):
        self.client = Client(ACCOUNT_SID, AUTH_TOKEN)

    async def send_sms(self, phone_to, message, phone_from=None):
        return self.client.messages.create(
            body=message,
            from_=phone_from or TWILIO_NUMBER,
            to=phone_to
        )
```

## Security Considerations

- Enable Supabase Row Level Security (RLS)
- Use HTTPS in production
- Validate all user inputs
- Rate limit API endpoints
- Sanitize SMS content

## Contributing

1. Fork the repository
2. Create a feature branch
3. Submit a pull request

## License

MIT License - Use freely for humanitarian purposes.

---

Built for social impact. Designed for resilience.
