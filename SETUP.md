# 🚀 Access-AI Setup Guide

Welcome to the **Access-AI** setup guide! This document is written specifically for non-technical users. By following these simple steps, you will have the entire application running on your computer in just a few minutes.

> [!NOTE]
> **What are we doing?**
> We are going to use a tool called **Docker**. Think of Docker as a "magic box" that contains all the complicated software, databases, and code needed to run Access-AI. You don't need to install anything else!

---

## 📋 Table of Contents

1. [Prerequisites: Installing Docker](#step-1-prerequisites---installing-docker)
2. [Opening Your Terminal](#step-2-opening-your-terminal)
3. [Starting the Application](#step-3-starting-the-application)
4. [Using the App](#step-4-using-the-app)
5. [Turning It Off](#step-5-turning-it-off)
6. [Troubleshooting](#troubleshooting)

---

## Step 1: Prerequisites - Installing Docker

Before we can start the app, your computer needs the "magic box" player (Docker Desktop).

1. **Go to the download page**: Click here to visit the [Docker Desktop for Mac](https://docs.docker.com/desktop/install/mac-install/) website.
2. **Choose your version**:
   - Click **Mac with Apple Silicon** if you have an M1, M2, M3, or M4 Mac.
   - Click **Mac with Intel chip** if you have an older Mac.
3. **Install it**: Once the file downloads, open it and drag the blue Docker whale icon into your `Applications` folder.
4. **Open Docker**: Go to your Applications folder and double-click **Docker**.

> [!IMPORTANT]  
> You must keep the Docker app open while using Access-AI. Look at the very top right of your Mac screen (near the Wi-Fi icon). You should see a small whale icon. If the whale has stopped animating and says "Docker Desktop is running" when you click it, you are ready to proceed!

---

## Step 2: Opening Your Terminal

We need to send your computer a simple text command to start everything up. We do this using an app called **Terminal** that is already built into your Mac.

1. Hold down the `Command (⌘)` key and press the `Spacebar` to open Spotlight Search.
2. Type the word **Terminal** and press `Enter`.
3. A small window with a text prompt will pop up.

---

## Step 3: Starting the Application

Now we will tell the Terminal exactly where your Access-AI files are, and tell it to start the app.

### 1. Go to the project folder

Copy the text below, paste it into your Terminal window, and press `Enter`:

```bash
cd ~/Desktop/Access-Ai
```

_(This stands for "change directory". It tells your computer to look inside the Access-Ai folder on your Desktop)._

### 2. Run the magic command

Copy the following command, paste it into your Terminal, and press `Enter`:

```bash
docker compose up --build -d
```

> [!TIP]
> **What is happening now?**
> Your computer is downloading the building blocks of the app and piecing them together. The very first time you do this, it might take **3 to 5 minutes**. You will see a lot of text scrolling by—this is completely normal!

When it finishes, the Terminal will say `Started` and give you back a normal typing prompt.

---

## Step 4: Using the App

The app is now running silently in the background! You access it just like any other website on the internet, but it lives securely on your own computer.

1. Open your favorite web browser (like Google Chrome, Safari, or Microsoft Edge).
2. Type the following address exactly as shown into the URL search bar at the very top of your browser, and press `Enter`:

**[http://localhost:7702](http://localhost:7702)**

🎉 **Congratulations!** You should now see the Access-AI dashboard and can begin using the application.

---

## Step 5: Turning it Off

When you are completely done using the app for the day, it's a good idea to turn it off so it doesn't use up your computer's memory or battery.

1. Open your **Terminal** window again.
2. Make sure you are still in the project folder (if you aren't sure, run `cd ~/Desktop/Access-Ai` again).
3. Type the following command and press `Enter`:

```bash
docker compose down
```

This will safely power down the app. When you want to use it again tomorrow, simply open Docker, open Terminal, and run `docker compose up -d` (you don't need the `--build` part the second time).

---

## Troubleshooting

> [!WARNING]
> **If the website doesn't load:**
>
> - Did you wait for the Terminal command to completely finish?
> - Did you type `http://localhost:7702` exactly? (Make sure you didn't type `https` by accident, it must be `http`).
> - Is Docker running? Check for the little whale icon in the top right of your Mac screen.

> [!WARNING]
> **If the Terminal says "Port is already allocated":**
> This means another app on your computer is using the same invisible channel (port) we need. Try restarting your Mac, opening Docker again, and repeating Step 3.
