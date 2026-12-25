CHAT\_APP/
│
├── app/                          # Expo Router (screens = routes)
│   ├── (auth)/
│   │   ├── login.tsx
│   │   └── register.tsx
│   │
│   ├── (chat)/
│   │   ├── index.tsx             # chat list screen
│   │   └── chat.tsx             # chat room screen
│   │
│   ├── \_layout.tsx
│   └── index.tsx
│
├── assets/
│   ├── images/
│   │   └── logo.png
│   ├── icons/
│   └── fonts/
│
├── components/
│   ├── ChatBubble.tsx
│   ├── MessageInput.tsx
│   ├── Avatar.tsx
│   ├── Header.tsx
│   └── Button.tsx
│
├── hooks/
│   ├── useAuth.ts
│   ├── useSocket.ts
│   └── useChat.ts
│
├── services/
│   ├── api.ts
│   ├── socket.ts
│   ├── auth.service.ts
│   └── chat.service.ts
│
├── store/
│   ├── auth.store.ts
│   ├── chat.store.ts
│   └── index.ts
│
├── types/
│   ├── user.types.ts
│   ├── message.types.ts
│   └── chat.types.ts
│
├── utils/
│   ├── formatDate.ts
│   ├── constants.ts
│   └── helpers.ts
│
├── constants/
│   ├── colors.ts
│   ├── config.ts
│   └── endpoints.ts
│
├── scripts/
│
├── app.json
├── tsconfig.json
├── package.json
└── README.md



OPTIONAL

lib/
supabase.ts OR firebase.ts

middleware/
auth.middleware.ts

context/
AuthContext.tsx

