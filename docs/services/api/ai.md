# AI Service (API)

## Overview

The AI Service is responsible for integrating with external AI providers, such as OpenRouter or Gemini. It manages prompt construction, maintains conversation history, and handles caching of AI responses to optimize performance and reduce API calls. The service dynamically adapts prompts based on the user's registered disability profile.

## Key Responsibilities

1. **AI Provider Integration**: Connects to the external LLM via Axios, handling headers, standard OpenAI message formats, and authentication.
2. **Caching Strategy**: Implements a dual tier caching system. It attempts to use Redis first, and falls back to an in-memory Map if Redis is unavailable or fails. Caches are keyed by a combination of the conversation ID and a hash of the user message.
3. **Adaptive Prompting**: Modifies the system prompt based on user disabilities (e.g., adding explicit instructions for blind, deaf, or motor-impaired users).
4. **Database Persistence**: Reads existing conversation history from the Prisma database and appends new messages (both user and AI responses) to the JSON array stored in the database.
5. **Resilience**: Implements a retry mechanism for rate limits and server errors (HTTP 429 and 500+). Includes a mock mode fallback for testing or missing API keys.

## Important Methods

### callAIProvider

Sends the formatted request to the AI model.

- Parameters: systemPrompt (string), history (array of messages), retries (number), delay (number).
- Returns: A string containing the AI's response text.

### sendMessage

The primary entry point for user interactions. It orchestrates caching, database loading, prompt building, and the actual AI call.

- Parameters: conversationId (string), userMessage (string), disabilityType (array of strings).
- Returns: The AI response string.

### buildSystemPrompt

Generates the foundational system prompt, applying conditional logic based on the user's specific disability profile to enforce accessibility constraints on the AI's output.
