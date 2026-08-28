# CivicFix AI - Deployment & OpenRouter Setup Guide

This guide explains how to fix OpenRouter Vision AI issues and deploy your project live to cloud platforms like **Render**, **Railway**, or **Vercel** in under 3 minutes.

---

## 🛠️ 1. Fixing Vision AI OpenRouter Integration

The backend in `server.js` uses an automated **Vision Model Fallback Chain**:
1. `google/gemini-2.0-flash-001` (Lightning fast, high accuracy, low cost)
2. `meta-llama/llama-3.2-11b-vision-instruct` (Open-weights multimodal)
3. `openai/gpt-4o-mini` (High precision vision)
4. Heuristic Fallback Classifier (Guarantees demo uptime even if API key has 0 credit)

### Common OpenRouter Vision Issues & Solutions:
- **Issue: "Invalid API key" or 401 Unauthorized**:
  - Open [.env](file:///c:/Users/yeswa/SYNORA/.env) and ensure your key starts with `sk-or-v1-...`.
  - Get a free key at [https://openrouter.ai/keys](https://openrouter.ai/keys).
- **Issue: Rate limits or 429 errors**:
  - The fallback chain automatically attempts the next model if one model is rate-limited.

---

## 🚀 2. Deploying to Render (Free - Recommended)

1. Push your project folder to a GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "Deploy CivicFix AI"
   git remote add origin https://github.com/YOUR_USERNAME/civicfix-ai.git
   git push -u origin main
   ```
2. Go to **[https://dashboard.render.com/select-repo](https://dashboard.render.com/select-repo)**.
3. Select your GitHub repository.
4. Render will auto-detect `render.yaml` or fill in:
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
5. Under **Environment Variables**, add:
   - `OPENROUTER_API_KEY` = `sk-or-v1-...`
6. Click **Create Web Service**. Your live URL will be ready in ~1 minute (`https://civicfix-ai.onrender.com`)!

---

## 🚆 3. Deploying to Railway (Free / Instant)

1. Go to **[https://railway.app/new](https://railway.app/new)**.
2. Select **Deploy from GitHub repo**.
3. Add environment variable `OPENROUTER_API_KEY`.
4. Railway will automatically generate your live public domain!
