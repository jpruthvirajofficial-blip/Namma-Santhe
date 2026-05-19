# Namma Santhe Ledger - Simplified Rural Finance 📔

Namma Santhe Ledger is a high-performance, mobile-first digital khata (ledger) application designed specifically for weekly village market (Santhe) vendors. It simplifies credit (Udari) tracking, expense management, and profit calculation with a UI optimized for rural usability.

## 🚀 Key Features

- **Quick Udari Entry**: Select a customer and add credit or payments in seconds using a large, touch-friendly numpad.
- **Daily Financial Dashboard**: Real-time summary of Total Outstanding Dues, Today's Sales, Today's Expenses, and Estimated Daily Profit.
- **Customer Management**: Easily add and search customers by Name or Phone Number.
- **Expense Tracking**: Log business costs (Transport, Stock, Rent) with a dedicated entry system.
- **WhatsApp Reminders**: Send automated, personalized payment reminders in one tap.
- **Offline First**: Powered by **Firebase Firestore Cloud Database** with offline persistence enabled, ensuring reliability in low-connectivity areas.
- **Secure Access**: Google Sign-In ensures that every vendor can only access their own business data.

## 🛠️ Technology Stack

- **Frontend**: React 19 (TypeScript) + Vite
- **Styling**: Tailwind CSS (Optimized for high-contrast village usage)
- **Animations**: Framer Motion
- **Backend & Database**: Firebase Firestore
- **Authentication**: Firebase Google Auth

## 📂 Project Structure

- `src/App.tsx`: Main application logic, state management, and component views.
- `src/services/firebase.ts`: Firebase initialization and centralized error handling for Firestore operations.
- `src/index.css`: Custom theme variables and utility classes for rural UX.
- `firestore.rules`: Hardened security rules ensuring data privacy and integrity.
- `firebase-blueprint.json`: Data schema definition for Customers, Transactions, and Expenses.

## 📈 Financial Logic

- **Today's Sales**: Sum of all 'Credit' transactions added today.
- **Today's Expenses**: Sum of all expense records added today.
- **Today's Profit**: `Total Sales - Total Expenses`.
- **Total Outstanding**: Sum of all pending dues across all customers.

## 📱 Rural UX Enhancements

- **Large Buttons**: Designed for easy tapping with one hand.
- **High Contrast**: Zinc and primary colors for readability in direct sunlight.
- **Numeric First**: Uses numpads for all financial inputs to prevent typing errors.
- **Fast Performance**: Lightweight dependencies for smooth operation on budget smartphones.

---
*Created for the Namma Santhe vendor community. Helping small businesses grow with simple digital tools.*
