# CivicFix AI - Supabase Auth & GitHub OAuth Setup Guide

This guide walks you through connecting your **GitHub Repository** and **Supabase Project** for **GitHub OAuth Authentication**.

---

## 🛠️ Step 1: Create a GitHub OAuth App

1. Go to your GitHub account: **[https://github.com/settings/developers](https://github.com/settings/developers)**.
2. Click **OAuth Apps** $\rightarrow$ **New OAuth App**.
3. Fill in the fields:
   - **Application name**: `CivicFix AI`
   - **Homepage URL**: `https://your-render-app.onrender.com` (or `http://localhost:3000`)
   - **Authorization callback URL**:
     `https://YOUR_SUPABASE_PROJECT_ID.supabase.co/auth/v1/callback`
     *(Replace `YOUR_SUPABASE_PROJECT_ID` with your project reference from Supabase)*
4. Click **Register application**.
5. Click **Generate a new client secret**.
6. Copy the **Client ID** and **Client Secret**.

---

## ⚡ Step 2: Enable GitHub Provider in Supabase

1. Open your **[Supabase Dashboard](https://supabase.com/dashboard)**.
2. Select your project and go to **Authentication** $\rightarrow$ **Providers** in the left menu.
3. Click **GitHub**.
4. Toggle **Enable GitHub provider** to **ON**.
5. Paste your **Client ID** and **Client Secret** from Step 1.
6. Click **Save**.

---

## 🔐 Step 3: Test GitHub OAuth Login

1. Open **`index.html`** in your browser (`http://localhost:3000/index.html`).
2. Click **"Continue as Citizen"** or **"Continue as Authority"**.
3. Click **"🐱 Sign in with GitHub"**.
4. GitHub will prompt you to authorize CivicFix AI and automatically log you into the portal!
