Legends FortuneX - Backend (Node.js + Express)
=============================================

This backend is ready to deploy on Render (or similar). It provides:
- /api/register   -> register user (stores in local SQLite)
- /api/login      -> login and return JWT token
- /api/create_preference -> create Mercado Pago preference (requires MP_TOKEN)
- /api/webhook    -> webhook endpoint for Mercado Pago notifications
- /health         -> basic health check

How to deploy on Render (recommended):
1. Download this folder and create a tar.gz (Render expects a tarball):
   tar -czf backend.tar.gz *
2. Go to https://render.com and click New -> Web Service
3. Choose "Upload a Tarball" and upload backend.tar.gz
4. Set these Environment Variables in Render dashboard:
   - MP_TOKEN (your Mercado Pago access token)
   - JWT_SECRET (a random secret string)
   - FRONTEND_URL (your Netlify front-end URL, e.g. https://seu-site.netlify.app)
   - BACKEND_URL (the URL Render will give you, e.g. https://seu-backend.onrender.com)
5. Build command: leave empty (not needed)
6. Start command: node server.js
7. Deploy. After deploy, Render will show your backend URL (https://...onrender.com)
8. Copy that URL and update your frontend config.js BACKEND_URL value to match.
9. Update FRONTEND_URL in Render env if you didn't set it earlier.

Notes:
- This backend uses SQLite for simplicity. For production use consider Render Postgres and adapt DB code.
- Mercado Pago: make sure MP_TOKEN is the production token if you want real charges.
- The backend denies 'ticket' (boleto) type by default in preference creation.

If you want, I can also:
- Create a .tar.gz for you and upload instructions, or
- Update your frontend files to point to the Render URL after you deploy — send me the URL when ready.
