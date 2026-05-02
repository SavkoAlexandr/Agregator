# Ads Aggregator (Node.js)

Client-server application for managing personal listings (ads) with authentication, search, filtering and sorting by configurable parameters.

## Tech stack

- Backend: Node.js, Express, MongoDB (Mongoose), JWT, Socket.IO
- Frontend: Vue 3 + Vite
- Security: password hashing (`bcryptjs`), CORS control, `helmet`, token-based auth

## Project structure

- `server` - REST API and real-time event server
- `client` - web interface (auth, ad publishing, search, filters, sorting)

## MongoDB setup

Use one of these options for `MONGO_URI` in `server/.env`:

- Local MongoDB:
  - `MONGO_URI=mongodb://127.0.0.1:27017/ads_aggregator`
- MongoDB Atlas:
  - `MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/ads_aggregator?retryWrites=true&w=majority`

Example `server/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/ads_aggregator
JWT_SECRET=super_secret_key_change_me
CLIENT_URLS=http://localhost:5173,http://localhost:5174
```

## Run locally (PowerShell)

1. Create env files:
   - `Copy-Item server/.env.example server/.env`
   - `Copy-Item client/.env.example client/.env`
2. Install dependencies:
   - `cd server`
   - `npm install`
   - `cd ../client`
   - `npm install`
3. Start backend (new terminal):
   - `cd server`
   - `npm run dev`
4. Start frontend (second terminal):
   - `cd client`
   - `npm run dev`
5. Open app:
   - `http://localhost:5173`

## API overview

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/ads?category=&city=&condition=&isActive=&minPrice=&maxPrice=&search=&sortBy=&order=`
- `POST /api/ads`
- `PUT /api/ads/:id`
- `DELETE /api/ads/:id`

All `/api/ads` routes require `Authorization: Bearer <token>`.

## Real-time notifications

Socket.IO emits:
- `ad:created`
- `ad:updated`
- `ad:deleted`

Client subscribes after login and refreshes ad list when an event arrives.

## Performance and scaling notes

- Add Redis adapter for Socket.IO in multi-instance deployment.
- Use MongoDB indexes (`userId`, `category`, `city`, `price`) and add index tuning for production queries.
- Add reverse proxy (Nginx) and horizontal scaling with PM2 or containers.
- For 1000+ concurrent users, run load tests and tune connection pooling, rate limits and cache strategy.

## Future improvements

- Add refresh tokens and secure cookie auth.
- Add role model (admin/user), audit logs and soft-delete.
- Add tests (unit + integration + e2e).
- Add CI/CD pipeline and observability (metrics, tracing, alerts).
