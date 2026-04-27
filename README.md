# Instagram-Automation-SAAS
A full-stack automation platform built with the MERN stack to streamline social media engagement for business accounts. It automates replies to DMs and comments using keyword-triggered workflows, integrates AI for smart responses, and provides analytics to track performance and optimize strategy.

---

## ✨ Features

- 💬 **Automated DMs & Comments**  
  Respond instantly to user messages and comments based on predefined keywords  

- 🤖 **AI Smart Replies**  
  Uses Gemini to generate contextual responses when no keyword match is found  

- 🔑 **Keyword Trigger System**  
  Custom triggers to control automated conversation flows  

- 📊 **Analytics Dashboard**  
  - Identify top-performing posts  
  - Detect low-performing content  
  - Track engagement metrics  

- 🧠 **Comment Summarization**  
  Summarizes post comments for quick insights  

- 🔄 **Conversation Flow Tracking**  
  Monitor recent keyword-triggered interactions and user journeys  

- 🌐 **Webhook Integration**  
  Real-time event handling using ngrok  

---

## 🛠️ Tech Stack

**Frontend:**  
- React.js  

**Backend:**  
- Node.js  
- Express.js  

**Database:**  
- MongoDB  

**Integrations & Tools:**  
- Meta Graph API  
- ngrok (for webhook tunneling)  
- Gemini AI (for smart replies)  

---

## ⚙️ How It Works

1. User sends a DM or comments on a post  
2. Webhook captures the event via Graph API  
3. System checks for keyword triggers  
4.  
   - If keyword matches → predefined response sent  
   - If no match → Gemini generates a smart reply  
5. Data is logged for analytics and insights  

---

## 📈 Use Cases

- Social media automation for businesses  
- Customer engagement bots  
- Marketing & campaign interaction tracking  
- AI-powered response systems  

---

## 🚀 Getting Started

### Prerequisites
- Node.js  
- MongoDB  
- Meta Developer Account (for Graph API access)  
- ngrok  

### Installation

```bash
# Clone the repo
git clone https://github.com/your-username/your-repo.git

# Install backend dependencies
cd dm-automator-backend
npm install

# Start backend
npm run dev

# Install frontend dependencies
cd ../dm-automator-frontend
npm install

# Start frontend
npm start

# in a new terminal
ngrok http 5000


Environment Variables Used -
PORT
MONGODB_URI
INSTAGRAM_APP_ID
INSTAGRAM_APP_SECRET
INSTAGRAM_ACCESS_TOKEN
INSTAGRAM_ACCOUNT_ID
INSTAGRAM_VERIFY_TOKEN
FACEBOOK_PAGE_ID
WEBHOOK_CALLBACK_URL
GEMINI_API_KEY
GEMINI_MODEL
GEMINI_DM_MODEL
GEMINI_DM_SYSTEM_PROMPT
GEMINI_DM_FALLBACK
FRONTEND_URL
FACEBOOK_PAGE_ACCESS_TOKEN
