# Unveil Backend

A complete, production-clean Node.js, Express, and MongoDB backend matching a standard MVC (Model-View-Controller / Model-Route-Controller) architecture using modern ES Modules (`"type": "module"`).

---

## Architecture Overview

The backend is structured inside the `backend/` directory adhering to the MVC design pattern:

```text
backend/
├── .env                  # Local environment configuration (ignored by git)
├── .env.example          # Template environment configuration
├── .gitignore            # Git ignore rules for backend
├── package.json          # Node.js project manifest & scripts (ES Modules)
└── src/
    ├── app.js            # Express application initialization & middleware
    ├── index.js          # Server entry point & database initialization
    ├── config/
    │   └── db.js         # MongoDB connection configuration via Mongoose
    ├── controllers/
    │   ├── authController.js # User registration, login, and profile logic
    │   ├── crewController.js # Crew creation, listing, details & membership
    │   └── gemController.js  # Hidden gems CRUD operations
    ├── middleware/
    │   └── errorHandler.js   # Centralized error handler & 404 middleware
    ├── models/
    │   ├── Crew.js       # Mongoose schema and model for Crews
    │   ├── Gem.js        # Mongoose schema and model for Hidden Gems
    │   └── User.js       # Mongoose schema, bcrypt password hashing & User model
    └── routes/
        ├── authRoutes.js # Routes for authentication (/api/auth)
        ├── crewRoutes.js # Routes for crews & membership (/api/crews)
        └── gemRoutes.js  # Routes for hidden gems (/api/gems)
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) (v16+ recommended, v18+ LTS preferred)
- [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) or a local MongoDB instance

---

## Environment Variables

Configure your environment settings in `backend/.env`. A template is provided in `backend/.env.example`:

```env
PORT=4000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>
```

| Variable | Description | Default |
| :--- | :--- | :--- |
| `PORT` | Port number on which the Express server listens | `4000` |
| `MONGODB_URI` | MongoDB connection string (Atlas URI or local `mongodb://localhost:27017/unveilDB`) | Required |

---

## Setup & Installation

1. Navigate to the `backend/` directory:
   ```bash
   cd backend
   ```

2. Copy the sample environment file and configure your credentials:
   ```bash
   cp .env.example .env
   ```

3. Install required dependencies:
   ```bash
   npm install
   ```

---

## Available Scripts

Inside the `backend/` directory, you can run:

- **Start in Production Mode**:
  ```bash
  npm start
  ```
  Runs `node src/index.js`.

- **Start in Development Mode (Live Reload)**:
  ```bash
  npm run dev
  ```
  Runs `nodemon src/index.js`.

---

## API Endpoints Reference

### 1. General & Health Check
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | API status and root greeting |
| `GET` | `/api/health` | Health check endpoint returning status and timestamp |

---

### 2. Authentication & Users (`/api/auth`)
*Note: `/register` and `/login` are also available at root level for backward compatibility.*

| Method | Endpoint | Request Body | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | `{ "fullName": "...", "email": "...", "password": "..." }` | Register new user (min 8 char password, hashed with bcrypt) |
| `POST` | `/api/auth/login` | `{ "email": "...", "password": "..." }` | Authenticate user & return user profile |
| `GET` | `/api/auth/users` | None | Get list of registered users (passwords omitted) |

---

### 3. Hidden Gems (`/api/gems`)
| Method | Endpoint | Request Body | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/gems` | None | Retrieve all hidden gems |
| `POST` | `/api/gems` | `{ "name": "...", "description": "...", "location": "...", "category": "..." }` | Create a new hidden gem |
| `GET` | `/api/gems/:id` | None | Get details of a single gem by MongoDB ObjectId |
| `PUT` | `/api/gems/:id` | `{ ...fieldsToUpdate }` | Update an existing hidden gem |
| `DELETE` | `/api/gems/:id` | None | Remove a hidden gem |

---

### 4. Crews & Small-Group Exploration (`/api/crews`)
| Method | Endpoint | Request Body | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/crews` | None | Retrieve all travel crews sorted by most recent |
| `POST` | `/api/crews` | `{ "name": "...", "destination": "...", "description": "...", "startDate": "...", "endDate": "...", "memberLimit": 5, "creatorId": "...", "creatorName": "..." }` | Create a new travel crew |
| `GET` | `/api/crews/:id` | None | Retrieve a specific crew by ID |
| `POST` | `/api/crews/membership` | `{ "crewId": "...", "action": "join" \| "leave", "memberId": "...", "memberName": "..." }` | Join or leave a crew |
| `DELETE` | `/api/crews/:id` | None | Delete a crew by ID |

---

## Error Handling & Response Standards

All API responses follow consistent JSON formats:

- **Success Response**:
  ```json
  {
    "success": true,
    "message": "Operation completed successfully!",
    "data": { ... }
  }
  ```

- **Error Response**:
  ```json
  {
    "success": false,
    "message": "Descriptive error message",
    "errors": [ ... ]
  }
  ```
