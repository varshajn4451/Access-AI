# 🏃‍♂️ How to Run the Access-AI Server

Welcome! This guide is written specifically for non-technical staff. It explains how to add your AI Key and start the Access-AI platform (the server).

---

## 🛠️ Step 1: Add Your AI API Key (First Time Only)

Before you can use the AI assistant, you need to provide your API key. We store this in a hidden configuration file. **You only need to do this step once!**

1. Open **Finder** on your Mac.
2. Go to your `Desktop` -> `Access-Ai` -> `apps` -> `api`.
3. You will see a file named `.env.example`.
   - _(If you don't see it, press `Command + Shift + Period (.)` on your keyboard to show hidden files)._
4. Right-click `.env.example` and select **Duplicate**.
5. Rename the duplicated file to exactly: `.env` (delete the "copy" and ".example" parts).
6. Open your new `.env` file with **TextEdit**.
7. Find the section that looks like this:
   ```text
   # [AI PROVIDER CONFIGURATION]
   AI_API_KEY=your_api_key_here
   AI_BASE_URL=https://openrouter.ai/api/v1/chat/completions
   AI_MODEL=google/gemini-pro
   ```
8. Replace `your_api_key_here` with your actual OpenRouter, Gemini, or OpenAI API key.
9. Save the file and close TextEdit.

---

## 🚀 Step 2: How to Start the Server

We have provided two ways to start the server. **Method A is highly recommended** for non-technical staff because it is fully automated!

### Method A: The Easy Automated Way (Recommended)

We created a simple smart script that will automatically check your Docker status and start the server for you.

1. **Open Docker:** Go to your `Applications` folder and double-click **Docker**. Wait until the little whale icon in the top right of your Mac's menu bar stops moving.
2. **Open Terminal:** Press `Command + Spacebar`, type **Terminal**, and press `Enter`.
3. Copy and paste this exact command into the Terminal and press `Enter`:
   ```bash
   cd ~/Desktop/Access-Ai && ./run.sh
   ```
4. The script will automatically start the server! When the Terminal prints `"🎉 Access-AI is ready!"`, proceed to Step 3.

### Method B: The Manual Way

If you prefer to start the server manually, you can use direct Docker commands.

1. **Open Docker:** Go to your `Applications` folder and double-click **Docker**.
2. **Open Terminal:** Press `Command + Spacebar`, type **Terminal**, and press `Enter`.
3. Go to the project folder by running:
   ```bash
   cd ~/Desktop/Access-Ai
   ```
4. Start the Docker servers by running:
   ```bash
   docker compose up --build -d
   ```
   _(Note: The first time you do this, it will take 3-5 minutes to download everything. You will see lots of text scrolling by—this is completely normal!)_
5. When the Terminal stops scrolling and gives you your typing cursor back, the server is running!

---

## 🌐 Step 3: Access the App

Once the server is running, you can use the app!

1. Open your web browser (Chrome, Safari, etc.).
2. Type exactly this address into the top URL bar:
   **[http://localhost:7702](http://localhost:7702)**
3. Press `Enter`. You should see the Access-AI dashboard!

---

## 🛑 Step 4: How to Stop the Server

When you are done using the app for the day, it's very important to turn the server off so it doesn't drain your computer's memory or battery.

**If you used the Easy Automated Way (Method A):**
Simply open your Terminal and run:

```bash
cd ~/Desktop/Access-Ai && ./stop.sh
```

**If you used the Manual Way (Method B):**
Open your Terminal and run:

```bash
cd ~/Desktop/Access-Ai
docker compose down
```

This safely turns the server off until you need it again. Have a great day!
