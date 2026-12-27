# 🎥 Vidtube — Twitter-Style Video Platform Backend

A scalable RESTful backend built with **Node.js, Express, and MongoDB** for a micro-video and social feed platform (combining Twitter/X-style threads and feeds with video streaming). Includes user authentication, video uploads, feed pagination, likes, comments, subscriptions/follows, and playlist management.

---

## ✨ Features

- **JWT Authentication & Authorization:** Secure signup, login, logout, and token refresh flow with hashed passwords (`bcrypt`) and HTTP-only cookies.
- **Video Management & Streaming:** Upload, edit, delete, and stream videos with thumbnail support and view counting.
- **Twitter-Style Micro-Posts (Tweets):** Create, update, and delete short text updates alongside video content.
- **Social Interactions:** Toggle likes on videos, comments, and tweets; add/edit/delete comments; follow/subscribe to creators.
- **Playlists & Watch History:** Create custom video playlists and automatically track user watch history.
- **Aggregation Pipelines:** Optimized MongoDB aggregation queries for fetching user profiles, subscriber counts, and video feeds with pagination.
- **Standardized API Responses:** Consistent error handling and JSON response wrappers across all endpoints.

---

## 🛠️ Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB & Mongoose (with aggregation pipelines)
- **Authentication:** JSON Web Tokens (JWT) & `bcrypt`
- **File Handling & Media Storage:** `multer` & `[e.g., Cloudinary / AWS S3]`
- **Utilities:** `cors`, `cookie-parser`, `dotenv`

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [MongoDB](https://www.mongodb.com/) (local instance or MongoDB Atlas cluster)
- `[Optional: Cloudinary / S3 account for media uploads]`

### Installation

1. **Clone the repository**
   ```bash
   git clone [https://github.com/](https://github.com/)<your-username>/<your-repo-name>.git
   cd <your-repo-name>
