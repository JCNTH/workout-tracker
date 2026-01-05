import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        {/* Subtle animated background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 left-[10%] w-72 h-72 bg-primary/5 rounded-full blur-3xl animate-[gentleFloat_8s_ease-in-out_infinite]" />
          <div className="absolute bottom-20 right-[15%] w-96 h-96 bg-primary/3 rounded-full blur-3xl animate-[gentleFloat_10s_ease-in-out_infinite_reverse]" />
        </div>
        
        <div className="relative mx-auto max-w-4xl px-4 py-32 sm:px-6 lg:px-8">
          <div className="text-center">
            {/* App Name - lowercase */}
            <h1 className="text-5xl font-semibold tracking-tight text-foreground sm:text-6xl md:text-7xl animate-[slideInUp_0.6s_ease-out]">
              pulse
            </h1>
            
            {/* Simple tagline */}
            <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground animate-[slideInUp_0.6s_ease-out_0.1s_both]">
              Track your workouts. Build better habits.
            </p>
            
            {/* CTA Buttons */}
            <div className="mt-12 flex flex-col items-center gap-4 sm:flex-row sm:justify-center animate-[slideInUp_0.6s_ease-out_0.2s_both]">
              <Link href="/login">
                <Button size="lg" className="w-full sm:w-auto px-8 bg-[#1B7A4C] hover:bg-[#166a41] text-white">
                  Get Started
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="ghost" size="lg" className="w-full sm:w-auto text-muted-foreground hover:text-foreground">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
