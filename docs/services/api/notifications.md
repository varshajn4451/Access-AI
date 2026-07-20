# Notifications Service (API)

## Overview

The Notifications Service manages outbound communications and scheduled reminders. It relies on Firebase Cloud Messaging (FCM) for push notifications and utilizes node-cron for scheduling delayed tasks, specifically for event reminders.

## Key Responsibilities

1. **Firebase Initialization**: Connects to the Firebase Admin SDK using environment credentials. Falls back to a mock logging mode if credentials are not provided.
2. **Push Notifications**: Retrieves user preferences from the database, constructs multicast messages, and dispatches them via FCM. Records all notifications in the database history.
3. **Scheduled Tasks**: Employs node-cron to schedule event reminders exactly 30 minutes before an event starts. Maintains a global memory registry of scheduled tasks to prevent leaks and allow cancellations.
4. **Accessible Reminders**: Customizes the reminder payload based on the user's disability profile, ensuring the notification contains relevant accessibility feature information for blind users and triggering appropriate haptic patterns.

## Important Methods

### sendPushNotification

Constructs and dispatches a push notification.

- Parameters: userId (string), payload (object containing title, body, type, hapticPattern, and groupId).
- Behavior: Looks up FCM tokens in user settings. Creates a database record for the notification. Sends via Firebase Admin or logs locally if in mock mode.

### scheduleEventReminder

Schedules a cron job to fire 30 minutes before an event.

- Parameters: bookingId (string).
- Behavior: Retrieves the event time. If the event is less than 30 minutes away, schedules it for 5 seconds in the future. Calculates the cron expression and registers it in the memory map.

### cancelEventReminder

Stops and removes a scheduled cron job.

- Parameters: bookingId (string).
- Behavior: Looks up the task in the memory map, stops it, and deletes the reference.
