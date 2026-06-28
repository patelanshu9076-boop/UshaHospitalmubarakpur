# Usha Hospital Premium Presentation Portal

A high-impact, modern, and fully responsive multi-speciality hospital web platform built for **Usha Hospital** (Phulpur, Prayagraj).

This application is designed using a premium, luxury blue & white medical theme, complete with state-of-the-art interactive modules, glassmorphism aesthetics, fluid motion transitions, dark-mode toggling, and offline appointment logging.

---

## 🏥 Hospital Overview
- **Hospital Name**: Usha Hospital
- **Hotline Phone**: `6386487107` (OPD / Information Office)
- **Emergency Phone**: `7054974343` (24/7 Critical Trauma/ICU Desk)
- **Contact Email**: `Usha_Hospital@gmail.com`
- **Location Address**: Mubarakpur, near Kapsa Mode, Phulpur, Prayagraj, Uttar Pradesh (मुबारकपुर, कपसा मोड़ के पास, फूलपुर, प्रयागराज)
- **Operating Hours**: 
  - OPD Consultations: Mon - Sat (09:00 AM - 05:00 PM)
  - Emergency / Ambulance / ICU: 24/7 Active

---

## ✨ Outstanding Features Implemented

### 1. 🧭 Navigation & Section Organization
- **Sticky Glassmorphic Header**: Backdrop filters that slide smoothly into opaque styling on scroll, with built-in dark mode switches and active navigation indicators.
- **Urgent Announcement Bar**: A top ticker featuring immediate clinical notice guidelines and a live ticking digital clock.
- **Scroll Spy**: Auto-tracks the patient's scrolling position to highlight active navigation menus dynamically.

### 2. 🔍 Unified Intelligent Search Box
- **Live Auto-Suggestion Search**: Accessible in the header, letting patients search for any doctor, qualification, specialty, or department (e.g. searching "Sanjeev" or "Pediatrics"). Clicking a suggestion scrolls the view smoothly to focus directly on that exact specialist or department card.

### 3. 🎯 Content & Sections
- **Hero Slider Section**: Combines high-priority CTA links (`Call Now`, `Book Appointment`, `Emergency Line`) and a smooth rotating daily health and wellness tips slider.
- **About & Core Strengths Bento Grid**: Introduces the hospital's patient-first ethics and showcases key medical strengths (Sterile Environments, Quick Diagnosis, Advanced ICU, Cashless Facilities).
- **18 Speciality Departments**: General Medicine, Orthopedics, Gynecology, Obstetrics, Pediatrics, General Surgery, Emergency Care, Trauma Care, ICU, Pathology, Pharmacy, Vaccination, Health Checkup, Diabetes Care, Blood Pressure, ECG, Minor Surgery, and Family Physician. Mapped to interactive tab filters.
- **Director Profile Showcase**: Prominent corporate biography of the Founder, Dr. Hans Prakash Mani (BSc, BHMS), with a personal quote, credentials, and achievements.
- **Interactive Doctor Roster**: Full directory of specialists, complete with qualification listings, available days/hours, and direct OPD appointment booking bindings.
- **Virtual tour Gallery**: Beautiful hospital imagery (Sterile ICU wards, laboratories, outer facades) with built-in hover zoom filters and an expanded full-screen lightbox modal.
- **19 Amenities list**: Full grid listing of amenities grouped into Advanced Medical, Patient Support, and Physical comforts.

### 4. 📅 Smart Appointment Booking Engine
- **In-App Local Persistence**: Keeps record of booked appointments inside the browser's `localStorage`.
- **My Bookings History List**: Allows patients to track, print, or cancel their scheduled consultation tickets.
- **Dynamic Doctor Recommendation**: Automatically filters and highlights relevant specialists based on the chosen department (e.g. picking Obstetrics suggests Gyn & Obs specialists).
- **Success Ticket Receipt Generator**: Generates an elegant print-ready invoice showing the Booking ID, Assigned Doctor, Preferred date, and OPD instructions.

---

## 🛠️ Technology Stack & Architecture
- **Framework**: React 19 + TypeScript (for strong type checking and structured component boundaries).
- **Build Tool**: Vite (for rapid build compilation and performance tracking).
- **Styling**: Tailwind CSS v4 (providing premium utility spacing, grid layouts, glassmorphism properties, and dark mode hooks).
- **Icons**: Lucide React (over 50 customizable medical vector icons managed safely inside a unified mapping module).
- **Animations**: Framer Motion (supplying fade-ins, sliding drawers, and spring-based page transitions).

---

## 📁 Repository File Tree
- `src/types.ts` - All TypeScript models (Doctor, Department, Facility, FAQ, Appointment, Testimonial, HealthTip).
- `src/data.ts` - Houses complete datasets containing 18 departments, full doctor lists, 19 facilities, reviews, and health tips.
- `src/components/LucideIcon.tsx` - Safe icon mapper mapping Lucide icon names to compiler-safe React vector components.
- `src/components/Header.tsx` - Sticky navigation, live clock, search bar suggestions, mobile drawer.
- `src/components/Hero.tsx` - Title presentations, metrics counter, health tip slider.
- `src/components/About.tsx` - Corporate introduction and core values bento.
- `src/components/Departments.tsx` - 18 specialty wings and categories with expandable details.
- `src/components/Doctors.tsx` - Director's message and specialist filter grids.
- `src/components/Facilities.tsx` - 19 hospital comforts and support details.
- `src/components/Gallery.tsx` - Image grids and visual lightbox overlays.
- `src/components/AppointmentForm.tsx` - Booking engine, dynamic filters, receipt tickets, and historic logs.
- `src/components/FAQs.tsx` - Interactive accordions.
- `src/components/Contact.tsx` - Interactive Google Map visual, feedback logs, and directory details.
- `src/components/Footer.tsx` - Quick links map, social icons, newsletter form, address.
- `src/components/FloatingControls.tsx` - Call, Emergency, WhatsApp, and Back-to-Top controls.
- `src/components/NotificationNotice.tsx` - Bottom dismissible update banner.
- `src/App.tsx` - Main orchestrator managing scroll observers, cross-routing, and dark mode state.
