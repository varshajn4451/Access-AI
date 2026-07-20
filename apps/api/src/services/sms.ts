/**
 * Send an OTP code to a phone number via SMS.
 *
 * When DEV_CONSOLE_OTP=true, the OTP is printed to the server console
 * instead of being sent via SMS. This is for local development without
 * Twilio credentials — the developer reads the OTP from the terminal.
 *
 * CRITICAL: The OTP value must NEVER be returned in any API response.
 */
export async function sendOTPviaSMS(phoneNumber: string, otp: string): Promise<void> {
  const message = `Your AccessAI verification code is: ${otp}. Valid for 5 minutes. Do not share this with anyone.`;

  if (process.env.DEV_CONSOLE_OTP === 'true') {
    // Development only: print to server console, never send to client
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`DEV MODE — OTP for ${phoneNumber}: ${otp}`);
    console.log('Check your server terminal for the OTP');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    return;
  }

  // Production: send real SMS via Twilio
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_PHONE_NUMBER;

  if (!accountSid || !authToken || !fromNumber || accountSid.includes('placeholder')) {
    console.warn('[SMS] Twilio credentials not configured or are placeholders.');
    console.warn(
      '[SMS] Running in Mock Mode. Please set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER in .env for real SMS.'
    );
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`MOCK SMS MODE — OTP for ${phoneNumber}: ${otp}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    return;
  }

  // Lazy-import twilio to avoid module-level initialization crash
  // when placeholder credentials are in .env
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const twilio = require('twilio');
  const client = twilio(accountSid, authToken);

  await client.messages.create({
    body: message,
    from: fromNumber,
    to: phoneNumber,
  });

  console.log(`[SMS] OTP sent to ${phoneNumber.slice(0, 4)}****${phoneNumber.slice(-3)}`);
}
