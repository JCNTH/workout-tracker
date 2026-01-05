import SwiftUI
import AuthenticationServices

// MARK: - Modern Auth View (Inspired by Strong, Hevy, MacroFactor)
struct AuthView: View {
    @StateObject private var viewModel = AuthViewModel()
    @State private var showEmailAuth = false
    @State private var isSignUp = false
    
    // Animation states
    @State private var titleOpacity: Double = 0
    @State private var buttonsOffset: CGFloat = 50
    @State private var buttonsOpacity: Double = 0
    
    var body: some View {
        ZStack {
            // Clean background (matches web)
            Color(.systemBackground)
                .ignoresSafeArea()
            
            VStack(spacing: 0) {
                Spacer()
                
                // Branding (no logo)
                VStack(spacing: 8) {
                    Text("pulse")
                        .font(.system(size: 42, weight: .semibold, design: .rounded))
                        .foregroundColor(.primary)
                    
                    Text("Track your workouts. Build better habits.")
                        .font(.system(size: 17, weight: .regular))
                        .foregroundColor(.secondary)
                }
                .opacity(titleOpacity)
                .padding(.bottom, 60)
                
                Spacer()
                
                // Auth buttons
                VStack(spacing: 16) {
                    // Google Sign In (Primary)
                    GoogleSignInButton(isLoading: viewModel.isLoading) {
                        Task {
                            await viewModel.signInWithGoogle()
                        }
                    }
                    
                    // Divider with text
                    HStack(spacing: 12) {
                        Rectangle()
                            .fill(Color(.systemGray4))
                            .frame(height: 1)
                        Text("or continue with")
                            .font(.caption)
                            .foregroundColor(.secondary)
                        Rectangle()
                            .fill(Color(.systemGray4))
                            .frame(height: 1)
                    }
                    .padding(.horizontal, 8)
                    
                    // Email Sign In Button
                    Button {
                        withAnimation(.spring(response: 0.4, dampingFraction: 0.8)) {
                            showEmailAuth = true
                            isSignUp = false
                        }
                        HapticManager.shared.impact(style: .light)
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "envelope.fill")
                                .font(.system(size: 16))
                            Text("Sign in with Email")
                                .font(.system(size: 17, weight: .semibold))
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 56)
                        .background(Color(red: 27/255, green: 122/255, blue: 76/255))
                        .foregroundColor(.white)
                        .cornerRadius(14)
                    }
                    .buttonStyle(ScaleButtonStyle())
                    
                    // Create Account Link
                    HStack(spacing: 4) {
                        Text("Don't have an account?")
                            .font(.subheadline)
                            .foregroundColor(.secondary)
                        Button {
                            withAnimation(.spring(response: 0.4, dampingFraction: 0.8)) {
                                showEmailAuth = true
                                isSignUp = true
                            }
                            HapticManager.shared.impact(style: .light)
                        } label: {
                            Text("Sign up")
                                .font(.subheadline)
                                .fontWeight(.semibold)
                                .foregroundColor(Color(red: 27/255, green: 122/255, blue: 76/255))
                        }
                    }
                    .padding(.top, 8)
                }
                .padding(.horizontal, 24)
                .offset(y: buttonsOffset)
                .opacity(buttonsOpacity)
                
                // Terms
                Text("By continuing, you agree to our Terms of Service and Privacy Policy")
                    .font(.caption)
                    .foregroundColor(.secondary)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 40)
                    .padding(.top, 24)
                    .padding(.bottom, 16)
                    .opacity(buttonsOpacity)
            }
            .padding(.bottom, 20)
        }
        .sheet(isPresented: $showEmailAuth) {
            EmailAuthSheet(isSignUp: $isSignUp, viewModel: viewModel)
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
                .presentationBackground(Color(.systemBackground))
        }
        .alert("Error", isPresented: $viewModel.showError) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(viewModel.errorMessage)
        }
        .onAppear {
            startAnimations()
        }
    }
    
    private func startAnimations() {
        // Title animation
        withAnimation(.easeOut(duration: 0.6).delay(0.1)) {
            titleOpacity = 1.0
        }
        
        // Buttons animation
        withAnimation(.spring(response: 0.6, dampingFraction: 0.8).delay(0.3)) {
            buttonsOffset = 0
            buttonsOpacity = 1.0
        }
    }
}

// MARK: - Google Sign In Button
struct GoogleSignInButton: View {
    let isLoading: Bool
    let action: () -> Void
    
    var body: some View {
        Button(action: action) {
            HStack(spacing: 12) {
                if isLoading {
                    ProgressView()
                        .progressViewStyle(CircularProgressViewStyle(tint: .primary))
                        .frame(width: 20, height: 20)
                } else {
                    // Google "G" logo (official colors - simplified)
                    Image(systemName: "")
                    GoogleLogoSimple()
                        .frame(width: 18, height: 18)
                }
                
                Text("Continue with Google")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundColor(.primary)
            }
            .frame(maxWidth: .infinity)
            .frame(height: 56)
            .background(Color.white)
            .overlay(
                RoundedRectangle(cornerRadius: 14)
                    .stroke(Color(.systemGray4), lineWidth: 1.5)
            )
            .cornerRadius(14)
        }
        .buttonStyle(ScaleButtonStyle())
        .disabled(isLoading)
    }
}

// MARK: - Simplified Google Logo
struct GoogleLogoSimple: View {
    var body: some View {
        // Using SVG-like path for Google's "G" logo
        ZStack {
            // Blue section
            Circle()
                .trim(from: 0.625, to: 1.0)
                .stroke(Color(red: 66/255, green: 133/255, blue: 244/255), lineWidth: 3)
                .rotationEffect(.degrees(-90))
            
            // Green section
            Circle()
                .trim(from: 0.375, to: 0.625)
                .stroke(Color(red: 52/255, green: 168/255, blue: 83/255), lineWidth: 3)
                .rotationEffect(.degrees(-90))
            
            // Yellow section
            Circle()
                .trim(from: 0.125, to: 0.375)
                .stroke(Color(red: 251/255, green: 188/255, blue: 5/255), lineWidth: 3)
                .rotationEffect(.degrees(-90))
            
            // Red section
            Circle()
                .trim(from: 0.0, to: 0.125)
                .stroke(Color(red: 234/255, green: 67/255, blue: 53/255), lineWidth: 3)
                .rotationEffect(.degrees(-90))
            
            // Blue bar (the G arm)
            Rectangle()
                .fill(Color(red: 66/255, green: 133/255, blue: 244/255))
                .frame(width: 10, height: 3)
                .offset(x: 4)
        }
    }
}


// MARK: - Email Auth Sheet
struct EmailAuthSheet: View {
    @Binding var isSignUp: Bool
    @ObservedObject var viewModel: AuthViewModel
    @Environment(\.dismiss) var dismiss
    
    @State private var email = ""
    @State private var password = ""
    @State private var confirmPassword = ""
    @State private var showPassword = false
    @State private var rememberMe = true
    
    @FocusState private var focusedField: Field?
    
    enum Field {
        case email, password, confirmPassword
    }
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 24) {
                    // Toggle between Sign In / Sign Up
                    Picker("Auth Mode", selection: $isSignUp) {
                        Text("Sign In").tag(false)
                        Text("Sign Up").tag(true)
                    }
                    .pickerStyle(.segmented)
                    .padding(.top, 8)
                    
                    // Form fields
                    VStack(spacing: 16) {
                        // Email field
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Email")
                                .font(.subheadline)
                                .fontWeight(.medium)
                                .foregroundColor(.secondary)
                            
                            TextField("your@email.com", text: $email)
                                .textContentType(.emailAddress)
                                .keyboardType(.emailAddress)
                                .textInputAutocapitalization(.never)
                                .autocorrectionDisabled()
                                .focused($focusedField, equals: .email)
                                .padding()
                                .background(Color(.systemGray6))
                                .cornerRadius(12)
                        }
                        
                        // Password field
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Password")
                                .font(.subheadline)
                                .fontWeight(.medium)
                                .foregroundColor(.secondary)
                            
                            HStack {
                                if showPassword {
                                    TextField("Enter password", text: $password)
                                        .focused($focusedField, equals: .password)
                                } else {
                                    SecureField("Enter password", text: $password)
                                        .focused($focusedField, equals: .password)
                                }
                                
                                Button {
                                    showPassword.toggle()
                                    HapticManager.shared.impact(style: .light)
                                } label: {
                                    Image(systemName: showPassword ? "eye.slash.fill" : "eye.fill")
                                        .foregroundColor(.secondary)
                                }
                            }
                            .textContentType(isSignUp ? .newPassword : .password)
                            .padding()
                            .background(Color(.systemGray6))
                            .cornerRadius(12)
                        }
                        
                        // Confirm password (sign up only)
                        if isSignUp {
                            VStack(alignment: .leading, spacing: 8) {
                                Text("Confirm Password")
                                    .font(.subheadline)
                                    .fontWeight(.medium)
                                    .foregroundColor(.secondary)
                                
                                SecureField("Confirm password", text: $confirmPassword)
                                    .textContentType(.newPassword)
                                    .focused($focusedField, equals: .confirmPassword)
                                    .padding()
                                    .background(Color(.systemGray6))
                                    .cornerRadius(12)
                            }
                            .transition(.asymmetric(
                                insertion: .opacity.combined(with: .move(edge: .top)),
                                removal: .opacity
                            ))
                        }
                    }
                    .animation(.spring(response: 0.4, dampingFraction: 0.8), value: isSignUp)
                    
                    // Remember Me toggle (sign in only)
                    if !isSignUp {
                        Toggle(isOn: $rememberMe) {
                            HStack(spacing: 8) {
                                Image(systemName: rememberMe ? "checkmark.circle.fill" : "circle")
                                    .foregroundColor(rememberMe ? .blue : .secondary)
                                Text("Remember me on this device")
                                    .font(.subheadline)
                                    .foregroundColor(.secondary)
                            }
                        }
                        .toggleStyle(.button)
                        .buttonStyle(.plain)
                    }
                    
                    // Submit button
                    Button {
                        Task {
                            if isSignUp {
                                await viewModel.signUp(email: email, password: password)
                            } else {
                                await viewModel.signIn(email: email, password: password)
                            }
                            
                            if !viewModel.showError {
                                // Save or clear remembered email based on toggle
                                if rememberMe {
                                    KeychainService.shared.saveEmail(email)
                                    KeychainService.shared.setRememberMe(true)
                                } else {
                                    KeychainService.shared.clearAll()
                                }
                                dismiss()
                            }
                        }
                        HapticManager.shared.impact(style: .medium)
                    } label: {
                        HStack {
                            if viewModel.isLoading {
                                ProgressView()
                                    .progressViewStyle(CircularProgressViewStyle(tint: .white))
                            } else {
                                Text(isSignUp ? "Create Account" : "Sign In")
                                    .font(.system(size: 17, weight: .semibold))
                            }
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 56)
                        .background(
                            LinearGradient(
                                colors: [Color(red: 27/255, green: 122/255, blue: 76/255), Color(red: 27/255, green: 122/255, blue: 76/255).opacity(0.8)],
                                startPoint: .leading,
                                endPoint: .trailing
                            )
                        )
                        .foregroundColor(.white)
                        .cornerRadius(14)
                    }
                    .buttonStyle(ScaleButtonStyle())
                    .disabled(viewModel.isLoading || !isFormValid)
                    .opacity(isFormValid ? 1.0 : 0.6)
                    
                    // Forgot password (sign in only)
                    if !isSignUp {
                        Button {
                            // TODO: Implement forgot password
                            HapticManager.shared.impact(style: .light)
                        } label: {
                            Text("Forgot password?")
                                .font(.subheadline)
                                .foregroundColor(Color(red: 27/255, green: 122/255, blue: 76/255))
                        }
                    }
                }
                .padding(24)
            }
            .navigationTitle(isSignUp ? "Create Account" : "Welcome Back")
            .navigationBarTitleDisplayMode(.large)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
            }
            .onAppear {
                // Load remembered email if available
                if let savedEmail = KeychainService.shared.getEmail() {
                    email = savedEmail
                }
                rememberMe = KeychainService.shared.shouldRemember()
            }
        }
    }
    
    private var isFormValid: Bool {
        let emailValid = email.contains("@") && email.contains(".")
        let passwordValid = password.count >= 6
        
        if isSignUp {
            return emailValid && passwordValid && password == confirmPassword
        }
        return emailValid && passwordValid
    }
}

// MARK: - Scale Button Style
struct ScaleButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.96 : 1.0)
            .animation(.spring(response: 0.3, dampingFraction: 0.7), value: configuration.isPressed)
    }
}

// MARK: - Haptic Manager
class HapticManager {
    static let shared = HapticManager()
    
    private init() {}
    
    func impact(style: UIImpactFeedbackGenerator.FeedbackStyle) {
        let generator = UIImpactFeedbackGenerator(style: style)
        generator.impactOccurred()
    }
    
    func notification(type: UINotificationFeedbackGenerator.FeedbackType) {
        let generator = UINotificationFeedbackGenerator()
        generator.notificationOccurred(type)
    }
}

// MARK: - Auth View Model
@MainActor
class AuthViewModel: ObservableObject {
    @Published var isLoading = false
    @Published var showError = false
    @Published var errorMessage = ""
    @Published var isAuthenticated = false
    @Published var currentUserEmail: String?
    @Published var currentUserName: String?
    @Published var currentUserAvatarURL: URL?
    
    init() {
        // Check for existing session
        Task {
            await checkSession()
        }
    }
    
    func checkSession() async {
        do {
            let session = try await supabase.auth.session
            isAuthenticated = true
            currentUserEmail = session.user.email
            
            // Extract user metadata from OAuth providers (Google, etc.)
            let metadata = session.user.userMetadata
            // Try different keys that providers use for avatar
            if let avatarURL = metadata["avatar_url"]?.stringValue {
                currentUserAvatarURL = URL(string: avatarURL)
            } else if let picture = metadata["picture"]?.stringValue {
                currentUserAvatarURL = URL(string: picture)
            }
            
            // Try different keys for display name
            if let fullName = metadata["full_name"]?.stringValue {
                currentUserName = fullName
            } else if let name = metadata["name"]?.stringValue {
                currentUserName = name
            }
            
            print("✅ Existing session found: \(session.user.email ?? "unknown")")
        } catch {
            isAuthenticated = false
            currentUserEmail = nil
            currentUserName = nil
            currentUserAvatarURL = nil
            print("ℹ️ No existing session")
        }
    }
    
    func signInWithGoogle() async {
        isLoading = true
        defer { isLoading = false }
        
        do {
            // Use OAuth flow with ASWebAuthenticationSession
            try await supabase.auth.signInWithOAuth(
                provider: .google,
                redirectTo: URL(string: "pulse://auth-callback")
            ) { (session: ASWebAuthenticationSession) in
                session.prefersEphemeralWebBrowserSession = false
            }
            
            isAuthenticated = true
            HapticManager.shared.notification(type: .success)
            print("✅ Google sign-in successful")
        } catch {
            showError(message: "Google sign-in failed: \(error.localizedDescription)")
            HapticManager.shared.notification(type: .error)
        }
    }
    
    func signIn(email: String, password: String) async {
        isLoading = true
        defer { isLoading = false }
        
        do {
            try await supabase.auth.signIn(email: email, password: password)
            isAuthenticated = true
            HapticManager.shared.notification(type: .success)
            print("✅ Email sign-in successful")
        } catch {
            showError(message: "Sign in failed: \(error.localizedDescription)")
            HapticManager.shared.notification(type: .error)
        }
    }
    
    func signUp(email: String, password: String) async {
        isLoading = true
        defer { isLoading = false }
        
        do {
            try await supabase.auth.signUp(email: email, password: password)
            isAuthenticated = true
            HapticManager.shared.notification(type: .success)
            print("✅ Sign-up successful")
        } catch {
            showError(message: "Sign up failed: \(error.localizedDescription)")
            HapticManager.shared.notification(type: .error)
        }
    }
    
    func signOut() async {
        do {
            try await supabase.auth.signOut()
            isAuthenticated = false
            HapticManager.shared.notification(type: .success)
        } catch {
            showError(message: "Sign out failed: \(error.localizedDescription)")
        }
    }
    
    private func showError(message: String) {
        errorMessage = message
        showError = true
        print("❌ Auth error: \(message)")
    }
}

#Preview {
    AuthView()
}
