# Learn German - Cahier des Charges

This document defines the product requirements, data model, and technical approach for a personal German learning app. The app lets a user create an account, add words and translations, and practice with cards while tracking progress over time.

## 1. Goals and Scope

### 1.1 Core goals
- Create an account with email, username, and password.
- Add and manage a personal word bank (German <-> French).
- Practice with cards showing either German or French, then type the translation.
- Track progress: accuracy, attempts, streaks, and totals.

### 1.2 Out of scope (initial version)
- Social features, sharing, or multi-user word lists beyond defaults.
- Audio, pronunciation, or speech recognition.
- Complex spaced repetition scheduling with push notifications.

## 2. Personas and User Stories

### 2.1 Persona
- Single user (you), learning German with French as native language.

### 2.2 User stories
- As a user, I can register and log in securely.
- As a user, I can add German and French translations with category and gender.
- As a user, I can import words in batch using JSON.
- As a user, I can practice and see the correct answer after submitting.
- As a user, I can review my performance daily, weekly, monthly, and all time.
- As a user, I can see how many words I know and my accuracy per word.

## 3. Functional Requirements

### 3.1 Authentication
- Register with email, username, password.
- Log in with email (or username) and password.
- Secure password storage (hash + salt).

### 3.2 Word bank management
- CRUD words.
- Each word can be either default (shared) or owned by a user.
- Fields: German, French, category, gender, metadata.
- Batch import of words from JSON.

### 3.3 Practice mode
- Start a practice session.
- App displays a card (German or French randomly chosen).
- User types translation and submits.
- App responds with correctness and the correct answer.

### 3.4 Progress tracking
- Track attempts and correct/incorrect by day, week, month, all time.
- Track per-word accuracy by day, week, month, all time.
- Track daily streak (consecutive days with at least one attempt).
- Track total number of words in the user bank.
- Consider words with accuracy > 70% as "known" for stats and filtering.

## 4. Data Model

### 4.1 Word entity
Each word is stored with the following structure:

```
id
owner_id (NULL if default)
german
french
category
gender
tags
metadata
```

Notes:
- `category`: noun, verb, adjective, etc.
- `gender`: masculine, feminine, neuter (for German and French).
- `tags`: free text list (e.g. "travel", "food").
- `metadata`: JSON string, used for conjugations or special forms.

### 4.2 User entity
```
id
email
username
password_hash
created_at
```

### 4.3 Practice stats (per user)
```
user_id
word_id
attempts_total
correct_total
attempts_today
correct_today
attempts_week
correct_week
attempts_month
correct_month
last_attempt_at
last_result
direction
```

Notes:
- `direction` stores fr->de or de->fr (so we keep one row per direction).

### 4.4 Daily streaks
```
user_id
streak_current
streak_best
last_practice_date
```

## 5. API Requirements

### 5.1 Auth
- `POST /api/register`
  - body: email, username, password
  - response: user info + auth token
- `POST /api/login`
  - body: email or username, password
  - response: user info + auth token

### 5.2 Words
- `GET /api/words`
  - returns default words + user words
- `POST /api/words`
  - create a word for the authenticated user
- `POST /api/words/import`
  - batch import words from JSON
- `PUT /api/words/:id`
  - update a word if owned by user
- `DELETE /api/words/:id`
  - delete a word if owned by user

### 5.3 Practice events
- `POST /api/practice/attempt`
  - body: word_id, direction (de->fr or fr->de), is_correct, answered_text, response_time_ms
  - updates per-word and global stats

### 5.4 Stats
- `GET /api/stats/summary`
  - returns daily, weekly, monthly, all-time stats, streaks, and totals
- `GET /api/stats/words`
  - returns per-word accuracy for user

## 6. Card Selection Strategy

Two possible approaches are viable. The recommendation is a hybrid:

### 6.1 Frontend-driven (recommended)
- Frontend loads all words (or paginated chunks).
- Frontend tracks the session state, recent failures, and card exposure.
- Backend records attempts and aggregate stats only.

Pros:
- Low backend complexity; no stateful scheduling needed.
- Great UX and responsiveness.

Cons:
- The selection logic is not centralized and depends on client behavior.

### 6.2 Backend-driven
- Frontend asks for the next card.
- Backend decides based on accuracy and recency stored in DB.

Pros:
- Centralized scheduling; consistent logic across clients.

Cons:
- More backend work; must track recency in DB.

### 6.3 Hybrid approach (best fit)
- Frontend selects a word using a local spaced repetition algorithm.
- Backend keeps per-word and direction accuracy and recency to improve selection weights.
- If frontend cannot fetch the full set, backend can provide a weighted batch.

## 7. Spaced Repetition Algorithm

### 7.1 Simple weighted algorithm (initial)
- Assign each word a weight:
  - Base weight: 1
  - Increase weight for low accuracy.
  - Increase weight if last attempt is old.
  - Increase weight for recent wrong answers.

Example score:
$$
score = 1 + (1 - accuracy) * 3 + days\_since\_last * 0.2 + recent\_fail\_bonus
$$

Pick a word randomly using weighted selection.

### 7.2 Direction selection
- Use independent accuracy for de->fr and fr->de.
- If the user is weaker in one direction, bias the direction choice.

## 8. UX and UI Notes

### 8.1 Pages
- Login / Register
- Word bank (list + add form)
- Practice screen (card + answer input)
- Stats dashboard

### 8.2 Feedback loop
- Show correct answer and whether the user was right.
- Offer quick retry for wrong answers.

## 9. Non-Functional Requirements

### 9.1 Security
- Store passwords with strong hashing (bcrypt or argon2).
- Use JWT or session tokens.

### 9.2 Performance
- Practice screen should respond instantly.
- Avoid loading too many words in a single request; consider pagination if needed.
- Keep at least the next 3 words preloaded.

### 9.3 Deployment and hosting
- Frontend: Vite + React.
- Backend: Cloudflare Workers + D1 database.

## 10. Improvements and Future Ideas

### 10.1 Learning quality
- Add spaced repetition based on SM-2 or Leitner system later.
- Track response time and prioritize slow answers.

### 10.2 Content
- Add default word packs by difficulty.
- Add verb conjugation helper UI using `metadata`.

### 10.3 UX
- Add "review mistakes" mode.
- Add daily goal reminders.

### 10.4 Stats
- Show progress charts and accuracy over time.
- Highlight words that keep failing.
- Show the list of words and allow sorting by accuracy; words with accuracy > 70% are considered "known".

## 11. Decisions

- Default words are not editable by the user (only on the server directly).
- Category and gender are free text.
- Word tags are supported.

## 12. Assumptions

- Single user initially, but built with multi-user support.
- Primary languages are German and French.
- Practice sessions can be short; no need for long-run scheduling.
