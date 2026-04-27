# Firebase setup

This version saves accounts and orders in Firebase.

## 1. Add your Firebase env values

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in these values from Firebase Console → Project settings → General → Your apps → Web app config:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

## 2. Enable Firebase Authentication

Firebase Console → Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.

Accounts use Firebase Authentication for email/password login.

## 3. Enable Firestore

Firebase Console → Build → Firestore Database → Create database.

Firestore stores:

- `users/{uid}` account profile documents
- `orders/{orderId}` order documents

## 4. Use these demo Firestore rules

These rules keep user profile documents private to the signed-in account, but orders are still open for demo/admin testing.

```js
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow create, read, update: if request.auth != null && request.auth.uid == userId;
    }

    match /orders/{orderId} {
      allow create: if true;
      allow read: if true;
      allow update: if true;
    }
  }
}
```

The `orders` rules are not production-secure because the demo admin page can update any order.

## 5. Install and run

```bash
npm install
npm run dev
```

## 6. Pages

- Storefront: `/`
- Login/create account: `/login`
- Account profile and order history: `/account`
- Checkout: `/checkout`
- Track order: `/track-order?orderId=ORDER_ID`
- Demo admin orders page: `/admin/orders`

## Notes

- Cart data still uses browser localStorage.
- Account login uses Firebase Authentication.
- Account profile data is stored in Firestore under the `users` collection.
- Orders are stored in Firestore under the `orders` collection.
- Signed-in checkout orders are linked to the account by `userId`.
- The admin page is not protected by login. Add admin authentication and locked-down Firestore rules before production use.
