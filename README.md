# Bitespeed Identity Reconciliation

This is a backend service built for the Bitespeed "Identity Reconciliation" task. It exposes a REST API that helps an e-commerce store automatically link and consolidate multiple purchases made by the same customer using different email addresses or phone numbers.

## 🚀 Live URL

**Hosted Endpoint:** `https://bitespeed-identity-api-yau0.onrender.com/identify`

## 🛠️ Tech Stack

* **Backend:** Node.js, Express, TypeScript
* **Database ORM:** Prisma
* **Database:** SQL (PostgreSQL, MySQL, or SQLite - depending on your Prisma configuration)

---

## 📌 API Documentation

### `POST /identify`

Finds or creates a consolidated customer profile based on the provided email and phone number. It intelligently links new contact info to older profiles as "secondary" contacts, and can even merge two separate profiles if a new request links them together.

**Request Body (JSON):**

```json
{
  "email": "mcfly@hillvalley.edu",
  "phoneNumber": "123456"
}

```

*(Note: You can pass just the email, just the phone number, or both.)*

**Success Response (200 OK):**

```json
{
  "contact": {
    "primaryContactId": 1,
    "emails": ["lorraine@hillvalley.edu", "mcfly@hillvalley.edu"],
    "phoneNumbers": ["123456"],
    "secondaryContactIds": [23]
  }
}

```

---

## 💻 Local Setup Instructions

Follow these steps to run the project on your local machine:

1. **Clone the repository:**
```bash
git clone https://github.com/Sandeep-Nagar-17/bitespeed-api.git
cd bitespeed-api

```


2. **Install dependencies:**
```bash
npm install

```


3. **Set up Environment Variables:**
Create a `.env` file in the root directory and add your database connection string and port:
```env
DATABASE_URL="your-database-connection-url-here"
PORT=3000

```


4. **Run Database Migrations:**
Sync your Prisma schema with your database.
```bash
npx prisma db push
npx prisma generate

```


5. **Start the server:**
```bash
npm run dev

```


---