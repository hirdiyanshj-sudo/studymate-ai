import type { Metadata } from "next";
import { AppProvider } from "@/context/AppContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "StudyMate AI — Intelligent Personal Study & Exam Companion",
  description:
    "AI-powered academic tutor, RAG study material analyzer, interactive quizzes, sample papers, spaced-repetition flashcards, and performance analytics.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
