import SwiftUI
import Supabase

@main
struct PulseApp: App {
    @StateObject private var authViewModel = AuthViewModel()
    
    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(authViewModel)
                .onOpenURL { url in
                    // Handle OAuth callback
                    Task {
                        do {
                            try await supabase.auth.session(from: url)
                            await authViewModel.checkSession()
                        } catch {
                            print("❌ Failed to handle auth callback: \(error)")
                        }
                    }
                }
                .task {
                    // Listen for auth state changes
                    for await state in supabase.auth.authStateChanges {
                        if [.initialSession, .signedIn, .signedOut].contains(state.event) {
                            authViewModel.isAuthenticated = state.session != nil
                        }
                    }
                }
        }
    }
}

// MARK: - Root Content View with Animated Transitions
struct ContentView: View {
    @EnvironmentObject var authViewModel: AuthViewModel
    @AppStorage("userTheme") private var userTheme: String = "system"
    @State private var showSplash = true
    
    private var colorScheme: ColorScheme? {
        switch userTheme {
        case "light": return .light
        case "dark": return .dark
        default: return nil // System default
        }
    }
    
    var body: some View {
        ZStack {
            if showSplash {
                SplashView()
                    .transition(.opacity)
            } else if authViewModel.isAuthenticated {
                MainTabView()
                    .transition(.asymmetric(
                        insertion: .move(edge: .trailing).combined(with: .opacity),
                        removal: .opacity
                    ))
            } else {
                AuthView()
                    .transition(.asymmetric(
                        insertion: .move(edge: .leading).combined(with: .opacity),
                        removal: .opacity
                    ))
            }
        }
        .animation(.spring(response: 0.5, dampingFraction: 0.8), value: authViewModel.isAuthenticated)
        .animation(.easeOut(duration: 0.3), value: showSplash)
        .preferredColorScheme(colorScheme)
        .onAppear {
            // Show splash for 1.5 seconds
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
                withAnimation {
                    showSplash = false
                }
            }
        }
    }
}

// MARK: - Animated Splash Screen
struct SplashView: View {
    @State private var scale: CGFloat = 0.8
    @State private var opacity: Double = 0
    
    var body: some View {
        ZStack {
            // Gradient background - Dark green accent
            LinearGradient(
                colors: [
                    Color(red: 27/255, green: 122/255, blue: 76/255).opacity(0.05),
                    Color.white
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()
            
            VStack(spacing: 20) {
                // App name - lowercase
                Text("pulse")
                    .font(.system(size: 42, weight: .semibold, design: .rounded))
                    .foregroundColor(.primary)
                    .opacity(opacity)
                    .scaleEffect(scale)
            }
        }
        .onAppear {
            // Entrance animation
            withAnimation(.spring(response: 0.8, dampingFraction: 0.6)) {
                scale = 1.0
                opacity = 1.0
            }
        }
    }
}
